import { and, eq, isNotNull, sql } from "drizzle-orm";
import type { Transaction } from "../../../shared/infrastructure/mysql/db.js";
import { combos, ofertas, ordenCombos, ordenDetalle, ordenes, plantas } from "../../../db/schema.js";
import type { OrderStatusRepositories } from "../application/change-order-status.js";

export const createOrderStatusRepositories = (tx: Transaction): OrderStatusRepositories => ({
  orders: {
    async lockStatus(id) {
      // Bloquear la orden evita que dos cancelaciones simultáneas devuelvan el stock dos veces.
      const [row] = await tx
        .select({ estado: ordenes.estado })
        .from(ordenes)
        .where(eq(ordenes.id, id))
        .for("update");
      return row?.estado ?? null;
    },
    async setStatus(id, status) {
      await tx
        .update(ordenes)
        .set({ estado: status, estadoActualizado: sql`NOW()` })
        .where(eq(ordenes.id, id));
    },
  },
  stock: {
    async restoreForOrder(orderId) {
      // El cupo de los combos vuelve primero (el checkout bloquea combos antes que plantas,
      // así las dos transacciones toman los locks en el mismo orden). Si el combo se borró o
      // no tiene cupo, no cambia nada. Sus plantas están en orden_detalle y vuelven abajo.
      const soldCombos = await tx
        .select({ comboId: ordenCombos.comboId, quantity: ordenCombos.cantidad })
        .from(ordenCombos)
        .where(eq(ordenCombos.ordenId, orderId))
        .orderBy(ordenCombos.comboId);
      for (const combo of soldCombos) {
        await tx
          .update(combos)
          .set({ cupo: sql`${combos.cupo} + ${combo.quantity}` })
          .where(and(eq(combos.id, combo.comboId), isNotNull(combos.cupo)));
      }
      const items = await tx
        .select({
          plantId: ordenDetalle.plantasId,
          quantity: ordenDetalle.cantidad,
          offerId: ordenDetalle.ofertaId,
          packs: ordenDetalle.packs,
        })
        .from(ordenDetalle)
        .where(eq(ordenDetalle.ordenesId, orderId))
        .orderBy(ordenDetalle.plantasId);
      for (const item of items) {
        await tx
          .update(plantas)
          .set({ stock: sql`${plantas.stock} + ${item.quantity}`, actualizado: sql`NOW()` })
          .where(eq(plantas.id, item.plantId));
        // El cupo de la oferta vuelve junto con el stock (si la oferta sigue existiendo y tiene cupo).
        if (item.offerId !== null && item.packs > 0) {
          await tx
            .update(ofertas)
            .set({ cupo: sql`${ofertas.cupo} + ${item.packs}` })
            .where(and(eq(ofertas.id, item.offerId), isNotNull(ofertas.cupo)));
        }
      }
    },
  },
});
