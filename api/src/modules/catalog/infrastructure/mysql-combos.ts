import { asc, eq, inArray, sql } from "drizzle-orm";
import type { Database } from "../../../shared/infrastructure/mysql/db.js";
import { comboImagenes, comboItems, combos, imagenes, plantas } from "../../../db/schema.js";
import { imageKinds } from "../domain/plant.js";
import type { ComboReadModel, ComboRecord } from "../application/combo-queries.js";

/** Imagen de la planta para el collage: la miniatura si tiene, si no la primera foto. */
const plantImage = sql<string | null>`(
  SELECT i.url FROM ${imagenes} AS i WHERE i.plantas_id = ${plantas.id}
  ORDER BY i.tipo = ${imageKinds.thumbnail} DESC, i.id LIMIT 1
)`;

/** Lee los combos con sus plantas y fotos en tres consultas (los combos son pocos). */
export class MySqlCombos implements ComboReadModel {
  constructor(private readonly db: Database) {}

  list() {
    return this.load();
  }

  async findById(id: number) {
    return (await this.load(id))[0] ?? null;
  }

  private async load(id?: number): Promise<ComboRecord[]> {
    const rows = await this.db
      .select()
      .from(combos)
      .where(id === undefined ? undefined : eq(combos.id, id))
      .orderBy(asc(combos.nombre), asc(combos.id));
    if (rows.length === 0) return [];
    const ids = rows.map((row) => row.id);
    const [items, images] = await Promise.all([
      this.db
        .select({
          comboId: comboItems.comboId,
          plantId: plantas.id,
          nombre: plantas.nombre,
          familia: plantas.familia,
          cantidad: comboItems.cantidad,
          precio: plantas.precio,
          discount: plantas.discount,
          stock: plantas.stock,
          habilitado: plantas.habilitado,
          visible: plantas.visible,
          imagen: plantImage,
        })
        .from(comboItems)
        .innerJoin(plantas, eq(plantas.id, comboItems.plantaId))
        .where(inArray(comboItems.comboId, ids))
        .orderBy(asc(plantas.nombre)),
      this.db
        .select({ comboId: comboImagenes.comboId, id: comboImagenes.id, url: comboImagenes.url, tipo: comboImagenes.tipo })
        .from(comboImagenes)
        .where(inArray(comboImagenes.comboId, ids))
        .orderBy(asc(comboImagenes.id)),
    ]);
    return rows.map((row) => ({
      id: row.id,
      nombre: row.nombre,
      descripcion: row.descripcion,
      precio: Number(row.precio),
      visible: Boolean(row.visible),
      destacado: Boolean(row.destacado),
      hasta: row.hasta,
      cupo: row.cupo,
      imagenes: images
        .filter((image) => image.comboId === row.id)
        .map(({ id: imageId, url, tipo }) => ({ id: imageId, url, tipo })),
      plantas: items
        .filter((item) => item.comboId === row.id)
        .map(({ comboId: _comboId, ...item }) => ({
          ...item,
          precio: Number(item.precio),
          habilitado: Boolean(item.habilitado),
          visible: Boolean(item.visible),
        })),
    }));
  }
}
