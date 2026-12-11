import { sql } from "drizzle-orm";
import type { Transaction } from "../../../shared/infrastructure/mysql/db.js";
import { ordenEventos } from "../../../db/schema.js";
import type { OrderEventLog } from "../application/ports.js";

/** Historial en `orden_eventos`, escrito con la transacción del caso de uso. */
export const createOrderEventLog = (tx: Transaction): OrderEventLog => ({
  async record(event, actor) {
    await tx.insert(ordenEventos).values(
      event.type === "order.placed"
        ? { ordenId: event.orderId, tipo: "creada", estadoNuevo: event.status, fecha: sql`NOW()` }
        : {
            ordenId: event.orderId,
            tipo: "estado_cambiado",
            estadoAnterior: event.from,
            estadoNuevo: event.to,
            usuarioId: actor?.userId ?? null,
            fecha: sql`NOW()`,
          },
    );
  },
});
