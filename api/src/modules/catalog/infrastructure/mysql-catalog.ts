import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Database } from "../../../shared/infrastructure/mysql/db.js";
import { imagenes, ordenDetalle, ordenes, plantas } from "../../../db/schema.js";
import { saleStatuses } from "../../orders/domain/order.js";
import type { CatalogReadModel, PlantView } from "../application/catalog-queries.js";

/** Plantas viejas tienen una sola etiqueta y `etiquetas` vacío. */
const labelsOf = (row: { etiqueta: string | null; etiquetas: string[] | null }) =>
  row.etiquetas ?? (row.etiqueta ? [row.etiqueta] : []);

const firstImage = sql<string | null>`(
  SELECT i.url FROM ${imagenes} AS i WHERE i.plantas_id = ${plantas.id} ORDER BY i.id LIMIT 1
)`;

/** Ventas: el join con órdenes solo matchea las que cuentan como venta (ver dominio de órdenes). */
const soldUnits = sql<number>`COALESCE(SUM(CASE WHEN ${ordenes.id} IS NOT NULL THEN ${ordenDetalle.cantidad} ELSE 0 END), 0)`;

export class MySqlCatalog implements CatalogReadModel {
  constructor(private readonly db: Database) {}

  async cards(family: string | null) {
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
      })
      .from(plantas)
      .where(and(eq(plantas.visible, true), family === null ? undefined : eq(plantas.familia, family)))
      .orderBy(asc(plantas.nombre));
    return rows.map(({ etiqueta, etiquetas, ...row }) => ({
      ...row,
      price: Number(row.price),
      label: etiqueta ?? "",
      labels: labelsOf({ etiqueta, etiquetas }),
    }));
  }

  async findById(id: number): Promise<PlantView | null> {
    const [plant] = await this.db.select().from(plantas).where(eq(plantas.id, id));
    if (!plant) return null;
    const images = await this.db
      .select({ id: imagenes.id, url: imagenes.url, tipo: imagenes.tipo })
      .from(imagenes)
      .where(eq(imagenes.plantasId, id))
      .orderBy(asc(imagenes.id));
    return { ...plant, precio: Number(plant.precio), etiquetas: labelsOf(plant), imagenes: images };
  }

  async unitsSold(id: number) {
    const [row] = await this.db
      .select({ units: sql<number>`COALESCE(SUM(${ordenDetalle.cantidad}), 0)` })
      .from(ordenDetalle)
      .innerJoin(ordenes, eq(ordenes.id, ordenDetalle.ordenesId))
      .where(and(eq(ordenDetalle.plantasId, id), inArray(ordenes.estado, [...saleStatuses])));
    return Number(row?.units ?? 0);
  }

  async inventory() {
    const rows = await this.db
      .select({
        id: plantas.id,
        nombre: plantas.nombre,
        categoria: plantas.familia,
        stock: plantas.stock,
        habilitado: plantas.habilitado,
        visible: plantas.visible,
        precio: plantas.precio,
        discount: plantas.discount,
        ventas: soldUnits,
      })
      .from(plantas)
      .leftJoin(ordenDetalle, eq(ordenDetalle.plantasId, plantas.id))
      .leftJoin(
        ordenes,
        and(eq(ordenes.id, ordenDetalle.ordenesId), inArray(ordenes.estado, [...saleStatuses])),
      )
      .groupBy(plantas.id)
      .orderBy(asc(plantas.nombre));
    return rows.map((row) => ({ ...row, precio: Number(row.precio), ventas: Number(row.ventas) }));
  }
}
