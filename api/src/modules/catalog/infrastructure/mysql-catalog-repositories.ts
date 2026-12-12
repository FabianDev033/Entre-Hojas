import { and, eq, inArray, sql } from "drizzle-orm";
import type { Transaction } from "../../../shared/infrastructure/mysql/db.js";
import { familias, imagenes, plantas } from "../../../db/schema.js";
import type { PlantDetails } from "../domain/plant.js";
import type { CatalogRepositories } from "../application/plant-commands.js";

/** Columnas de la ficha. petFriendly, habilitado, visible y stockMinimo solo se escriben si vinieron. */
const columns = (details: PlantDetails) => ({
  nombre: details.nombre,
  familia: details.familia,
  precio: details.precio.toDecimalString(),
  discount: details.discount,
  etiqueta: details.etiqueta,
  etiquetas: details.etiquetas,
  origen: details.origen,
  tipo: details.tipo,
  iluminacion: details.iluminacion,
  resistencia: details.resistencia,
  tamano: details.tamano,
  cuidado: details.cuidado,
  descripcion: details.descripcion,
  ...(details.petFriendly !== undefined && { petFriendly: details.petFriendly }),
  ...(details.habilitado !== undefined && { habilitado: details.habilitado }),
  ...(details.visible !== undefined && { visible: details.visible }),
  ...(details.stockMinimo !== undefined && { stockMinimo: details.stockMinimo }),
});

export const createCatalogRepositories = (tx: Transaction): CatalogRepositories => ({
  plants: {
    async insert(details, stock) {
      const [result] = await tx.insert(plantas).values({ ...columns(details), stock });
      return result.insertId;
    },
    async lockStock(id) {
      const [plant] = await tx.select({ stock: plantas.stock }).from(plantas).where(eq(plantas.id, id)).for("update");
      return plant ? plant.stock : null;
    },
    async update(id, details) {
      await tx
        .update(plantas)
        .set({ ...columns(details), actualizado: sql`NOW()` })
        .where(eq(plantas.id, id));
    },
    async setStock(id, stock) {
      await tx.update(plantas).set({ stock, actualizado: sql`NOW()` }).where(eq(plantas.id, id));
    },
    async setVisible(id, visible) {
      const [result] = await tx.update(plantas).set({ visible, actualizado: sql`NOW()` }).where(eq(plantas.id, id));
      return result.affectedRows > 0;
    },
  },
  images: {
    lockForPlant(plantId) {
      return tx
        .select({ id: imagenes.id, url: imagenes.url, tipo: imagenes.tipo })
        .from(imagenes)
        .where(eq(imagenes.plantasId, plantId))
        .for("update");
    },
    async add(plantId, urls, kind) {
      if (!urls.length) return;
      await tx.insert(imagenes).values(urls.map((url) => ({ url, plantasId: plantId, tipo: kind })));
    },
    async remove(plantId, ids) {
      if (!ids.length) return;
      await tx.delete(imagenes).where(and(eq(imagenes.plantasId, plantId), inArray(imagenes.id, ids)));
    },
    async isReferenced(url) {
      const [row] = await tx.select({ id: imagenes.id }).from(imagenes).where(eq(imagenes.url, url)).limit(1);
      return Boolean(row);
    },
  },
  families: {
    async exists(name) {
      const [row] = await tx.select({ id: plantas.id }).from(plantas).where(eq(plantas.familia, name)).limit(1);
      return Boolean(row);
    },
    async lockImage(name) {
      const [row] = await tx.select({ imagen: familias.imagen }).from(familias).where(eq(familias.nombre, name)).for("update");
      return row?.imagen ?? null;
    },
    async setImage(name, url) {
      await tx
        .insert(familias)
        .values({ nombre: name, imagen: url })
        .onDuplicateKeyUpdate({ set: { imagen: url, actualizado: sql`NOW()` } });
    },
    async removeImage(name) {
      await tx.delete(familias).where(eq(familias.nombre, name));
    },
  },
});
