import { eq, sql } from "drizzle-orm";
import type { Transaction } from "../../../shared/infrastructure/mysql/db.js";
import { Money } from "../../../shared/domain/money.js";
import { compras, comprasDetalle, plantas } from "../../../db/schema.js";
import { lineSubtotal, type PurchaseDraft } from "../domain/purchase.js";
import type { PurchaseRepositories } from "../application/purchase-commands.js";

export const createPurchaseRepositories = (tx: Transaction): PurchaseRepositories => {
  const insertLines = async (purchaseId: number, draft: PurchaseDraft) => {
    if (!draft.lines.length) return;
    await tx.insert(comprasDetalle).values(
      draft.lines.map((line) => ({
        compraId: purchaseId,
        descripcion: line.description,
        tipo: line.type,
        cantidad: line.quantity,
        precioUnitario: line.unitPrice.toDecimalString(),
        subtotal: lineSubtotal(line).toDecimalString(),
        plantaId: line.plantId,
      })),
    );
  };

  return {
    purchases: {
      async lock(id) {
        const [purchase] = await tx
          .select({ anulada: compras.anulada, stockAplicado: compras.stockAplicado, version: compras.version })
          .from(compras)
          .where(eq(compras.id, id))
          .for("update");
        if (!purchase) return null;
        const lines = await tx
          .select()
          .from(comprasDetalle)
          .where(eq(comprasDetalle.compraId, id))
          .for("update");
        return {
          voided: purchase.anulada,
          stockApplied: purchase.stockAplicado,
          version: purchase.version,
          lines: lines.map((line) => ({
            description: line.descripcion,
            type: line.tipo,
            quantity: line.cantidad,
            unitPrice: Money.fromDecimal(line.precioUnitario),
            plantId: line.plantaId,
          })),
        };
      },
      async insert(draft, total) {
        const [result] = await tx.insert(compras).values({
          fecha: draft.date,
          proveedor: draft.supplier,
          observaciones: draft.notes,
          total: total.toDecimalString(),
          stockAplicado: true,
        });
        await insertLines(result.insertId, draft);
        return result.insertId;
      },
      async update(id, draft, total) {
        await tx
          .update(compras)
          .set({
            fecha: draft.date,
            proveedor: draft.supplier,
            observaciones: draft.notes,
            total: total.toDecimalString(),
            version: sql`${compras.version} + 1`,
          })
          .where(eq(compras.id, id));
        await tx.delete(comprasDetalle).where(eq(comprasDetalle.compraId, id));
        await insertLines(id, draft);
      },
      async markVoided(id) {
        await tx
          .update(compras)
          .set({ anulada: true, version: sql`${compras.version} + 1` })
          .where(eq(compras.id, id));
      },
    },
    plants: {
      async lock(id) {
        const [plant] = await tx
          .select({ name: plantas.nombre, stock: plantas.stock })
          .from(plantas)
          .where(eq(plantas.id, id))
          .for("update");
        return plant ? { name: plant.name, stock: Number(plant.stock) } : null;
      },
      async setStock(id, stock) {
        await tx.update(plantas).set({ stock, actualizado: sql`NOW()` }).where(eq(plantas.id, id));
      },
    },
  };
};
