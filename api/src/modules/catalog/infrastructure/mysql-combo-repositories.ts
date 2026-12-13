import { and, eq, inArray, sql } from "drizzle-orm";
import type { Transaction } from "../../../shared/infrastructure/mysql/db.js";
import { comboImagenes, comboItems, combos, plantas } from "../../../db/schema.js";
import type { ComboDetails } from "../domain/combo.js";
import type { ComboRepositories } from "../application/combo-commands.js";

const columns = (details: ComboDetails) => ({
  nombre: details.name,
  descripcion: details.description,
  precio: details.price.toDecimalString(),
  visible: details.visible,
  destacado: details.featured,
  hasta: details.endsOn,
  cupo: details.combosLeft,
});

export const createComboRepositories = (tx: Transaction): ComboRepositories => ({
  combos: {
    async insert(details) {
      const [result] = await tx.insert(combos).values(columns(details));
      return result.insertId;
    },
    async lock(id) {
      const [row] = await tx.select({ id: combos.id }).from(combos).where(eq(combos.id, id)).for("update");
      return Boolean(row);
    },
    async update(id, details) {
      await tx
        .update(combos)
        .set({ ...columns(details), actualizado: sql`NOW()` })
        .where(eq(combos.id, id));
    },
    async setVisible(id, visible) {
      const [result] = await tx.update(combos).set({ visible, actualizado: sql`NOW()` }).where(eq(combos.id, id));
      return result.affectedRows > 0;
    },
    async delete(id) {
      await tx.delete(comboItems).where(eq(comboItems.comboId, id));
      await tx.delete(combos).where(eq(combos.id, id));
    },
  },
  items: {
    async replace(comboId, items) {
      await tx.delete(comboItems).where(eq(comboItems.comboId, comboId));
      if (items.length === 0) return;
      await tx
        .insert(comboItems)
        .values(items.map((item) => ({ comboId, plantaId: item.plantId, cantidad: item.quantity })));
    },
  },
  plants: {
    async existing(ids) {
      if (ids.length === 0) return [];
      const rows = await tx.select({ id: plantas.id }).from(plantas).where(inArray(plantas.id, [...ids]));
      return rows.map((row) => row.id);
    },
  },
  images: {
    lockForCombo(comboId) {
      return tx
        .select({ id: comboImagenes.id, url: comboImagenes.url, tipo: comboImagenes.tipo })
        .from(comboImagenes)
        .where(eq(comboImagenes.comboId, comboId))
        .for("update");
    },
    async add(comboId, urls, kind) {
      if (urls.length === 0) return;
      await tx.insert(comboImagenes).values(urls.map((url) => ({ comboId, url, tipo: kind })));
    },
    async remove(comboId, ids) {
      if (ids.length === 0) return;
      await tx.delete(comboImagenes).where(and(eq(comboImagenes.comboId, comboId), inArray(comboImagenes.id, [...ids])));
    },
  },
});
