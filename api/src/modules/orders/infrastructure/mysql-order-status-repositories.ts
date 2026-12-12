import { and, eq, isNotNull, sql } from "drizzle-orm";
import type { Transaction } from "../../../shared/infrastructure/mysql/db.js";
import { ofertas, ordenDetalle, ordenes, plantas } from "../../../db/schema.js";
import type { OrderStatusRepositories } from "../application/change-order-status.js";
import { createOrderEventLog } from "./mysql-order-events.js";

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
  events: createOrderEventLog(tx),
});
