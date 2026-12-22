import { and, asc, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import type { Database } from "../../../shared/infrastructure/mysql/db.js";
import { familias, imagenes, ofertas, ordenDetalle, ordenes, plantas } from "../../../db/schema.js";
import { saleStatuses } from "../../orders/domain/order.js";
import { isOfferAvailable } from "../domain/offer.js";
import { imageKinds, isLowStock } from "../domain/plant.js";
import type { CatalogReadModel, OfferConfigView, OfferView } from "../application/catalog-queries.js";

/** Plantas viejas tienen una sola etiqueta y `etiquetas` vacío. */
const labelsOf = (row: { etiqueta: string | null; etiquetas: string[] | null }) =>
  row.etiquetas ?? (row.etiqueta ? [row.etiqueta] : []);

/** Imagen de la tarjeta: la miniatura si tiene, si no la primera foto. */
const firstImage = sql<string | null>`(
  SELECT i.url FROM ${imagenes} AS i WHERE i.plantas_id = ${plantas.id}
  ORDER BY i.tipo = ${imageKinds.thumbnail} DESC, i.id LIMIT 1
)`;

/** Ventas: el join con órdenes solo matchea las que cuentan como venta (ver dominio de órdenes). */
const soldUnits = sql<number>`COALESCE(SUM(CASE WHEN ${ordenes.id} IS NOT NULL THEN ${ordenDetalle.cantidad} ELSE 0 END), 0)`;

/** Columnas de la oferta para un left join (todas null si la planta no tiene). */
const offerColumns = {
  cantidad: ofertas.cantidad,
  precio: ofertas.precio,
  activa: ofertas.activa,
  destacada: ofertas.destacada,
  hasta: ofertas.hasta,
  cupo: ofertas.cupo,
};
type OfferRow = { [K in keyof typeof offerColumns]: (typeof offerColumns)[K]["_"]["data"] | null };

/** Oferta completa, o null si la planta no tiene. La disponibilidad la decide el dominio. */
function offerConfig(row: OfferRow, today: string): OfferConfigView | null {
  if (row.cantidad === null || row.precio === null) return null;
  const offer = {
    cantidad: row.cantidad,
    precio: Number(row.precio),
    hasta: row.hasta,
    cupo: row.cupo,
    activa: Boolean(row.activa),
    destacada: Boolean(row.destacada),
  };
  return {
    ...offer,
    disponible: isOfferAvailable({ active: offer.activa, endsOn: offer.hasta, packsLeft: offer.cupo }, today),
  };
}

/** Lo que ve la tienda: la oferta solo si está disponible hoy. */
function publicOffer(row: OfferRow, today: string): OfferView | null {
  const config = offerConfig(row, today);
  if (!config?.disponible) return null;
  return { cantidad: config.cantidad, precio: config.precio, hasta: config.hasta, cupo: config.cupo };
}

export class MySqlCatalog implements CatalogReadModel {
  constructor(private readonly db: Database) {}

  async cards(family: string | null, today: string) {
    const rows = await this.db
      .select({
        id: plantas.id,
        stock: plantas.stock,
        habilitado: plantas.habilitado,
        name: plantas.nombre,
        family: plantas.familia,
        price: plantas.precio,
        image: firstImage,
        discount: plantas.discount,
        etiqueta: plantas.etiqueta,
        etiquetas: plantas.etiquetas,
        offer: offerColumns,
      })
      .from(plantas)
      .leftJoin(ofertas, eq(ofertas.plantaId, plantas.id))
      .where(and(eq(plantas.visible, true), family === null ? undefined : eq(plantas.familia, family)))
      .orderBy(asc(plantas.nombre));
    return rows.map(({ etiqueta, etiquetas, offer, ...row }) => {
      const available = offer ? publicOffer(offer, today) : null;
      return {
        ...row,
        price: Number(row.price),
        label: etiqueta ?? "",
        labels: labelsOf({ etiqueta, etiquetas }),
        offer: available && { quantity: available.cantidad, price: available.precio },
      };
    });
  }

  async findById(id: number, today: string) {
    const [row] = await this.db
      .select({ plant: plantas, offer: offerColumns })
      .from(plantas)
      .leftJoin(ofertas, eq(ofertas.plantaId, plantas.id))
      .where(eq(plantas.id, id));
    if (!row) return null;
    const { plant, offer } = row;
    const images = await this.db
      .select({ id: imagenes.id, url: imagenes.url, tipo: imagenes.tipo })
      .from(imagenes)
      .where(eq(imagenes.plantasId, id))
      .orderBy(asc(imagenes.id));
    return {
      ...plant,
      precio: Number(plant.precio),
      etiquetas: labelsOf(plant),
      imagenes: images,
      oferta: offer ? publicOffer(offer, today) : null,
      ofertaConfig: offer ? offerConfig(offer, today) : null,
    };
  }

  async unitsSold(id: number) {
    const [row] = await this.db
      .select({ units: sql<number>`COALESCE(SUM(${ordenDetalle.cantidad}), 0)` })
      .from(ordenDetalle)
      .innerJoin(ordenes, eq(ordenes.id, ordenDetalle.ordenesId))
      .where(and(eq(ordenDetalle.plantasId, id), inArray(ordenes.estado, [...saleStatuses])));
    return Number(row?.units ?? 0);
  }

  async inventory(today: string) {
    const rows = await this.db
      .select({
        id: plantas.id,
        nombre: plantas.nombre,
        categoria: plantas.familia,
        stock: plantas.stock,
        stockMinimo: plantas.stockMinimo,
        habilitado: plantas.habilitado,
        visible: plantas.visible,
        precio: plantas.precio,
        discount: plantas.discount,
        ventas: soldUnits,
        imagen: firstImage,
        offer: offerColumns,
      })
      .from(plantas)
      .leftJoin(ofertas, eq(ofertas.plantaId, plantas.id))
      .leftJoin(ordenDetalle, eq(ordenDetalle.plantasId, plantas.id))
      .leftJoin(
        ordenes,
        and(eq(ordenes.id, ordenDetalle.ordenesId), inArray(ordenes.estado, [...saleStatuses])),
      )
      .groupBy(plantas.id, ofertas.id)
      .orderBy(asc(plantas.nombre));
    return rows.map(({ offer, ...row }) => {
      const config = offer ? offerConfig(offer, today) : null;
      return {
        ...row,
        precio: Number(row.precio),
        ventas: Number(row.ventas),
        stockBajo: isLowStock(row.stock, row.stockMinimo),
        oferta: config && { cantidad: config.cantidad, precio: config.precio, disponible: config.disponible },
      };
    });
  }

  async featuredOffer(today: string) {
    const rows = await this.db
      .select({
        plantId: plantas.id,
        nombre: plantas.nombre,
        familia: plantas.familia,
        imagen: firstImage,
        precio: plantas.precio,
        discount: plantas.discount,
        offer: offerColumns,
      })
      .from(ofertas)
      .innerJoin(plantas, eq(plantas.id, ofertas.plantaId))
      .where(
        and(
          eq(ofertas.destacada, true),
          eq(plantas.visible, true),
          eq(plantas.habilitado, true),
          sql`${plantas.stock} >= ${ofertas.cantidad}`,
        ),
      )
      .limit(1);
    const row = rows[0];
    const oferta = row && publicOffer(row.offer, today);
    if (!row || !oferta) return null;
    return {
      plantId: row.plantId,
      nombre: row.nombre,
      familia: row.familia,
      imagen: row.imagen,
      precio: Number(row.precio),
      discount: row.discount,
      oferta,
    };
  }

  async offers(today: string) {
    const rows = await this.db
      .select({
        plantId: plantas.id,
        nombre: plantas.nombre,
        familia: plantas.familia,
        precio: plantas.precio,
        discount: plantas.discount,
        stock: plantas.stock,
        habilitado: plantas.habilitado,
        visible: plantas.visible,
        offer: offerColumns,
      })
      .from(ofertas)
      .innerJoin(plantas, eq(plantas.id, ofertas.plantaId))
      .orderBy(asc(plantas.familia), asc(plantas.nombre));
    return rows.map(({ offer, ...row }) => ({
      ...row,
      precio: Number(row.precio),
      oferta: offerConfig(offer, today)!,
    }));
  }

  async families(onlyVisible: boolean) {
    const rows = await this.db
      .select({
        nombre: plantas.familia,
        cantidad: sql<number>`COUNT(*)`,
        imagen: sql<string | null>`MAX(${familias.imagen})`,
      })
      .from(plantas)
      .leftJoin(familias, eq(familias.nombre, plantas.familia))
      .where(and(isNotNull(plantas.familia), ne(plantas.familia, ""), onlyVisible ? eq(plantas.visible, true) : undefined))
      .groupBy(plantas.familia)
      .orderBy(asc(plantas.familia));
    return rows.map((row) => ({ nombre: row.nombre!, cantidad: Number(row.cantidad), imagen: row.imagen }));
  }
}
