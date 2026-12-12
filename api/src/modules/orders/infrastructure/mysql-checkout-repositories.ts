import { eq, inArray, sql } from "drizzle-orm";
import { Money } from "../../../shared/domain/money.js";
import type { Transaction } from "../../../shared/infrastructure/mysql/db.js";
import { clientes, ordenDetalle, ordenes, plantas } from "../../../db/schema.js";
import type { CheckoutRepositories } from "../application/ports.js";
import { createOrderEventLog } from "./mysql-order-events.js";

export const createCheckoutRepositories = (tx: Transaction): CheckoutRepositories => ({
  plants: {
    async lockForSale(ids) {
      if (ids.length === 0) return [];
      // Ordenar por id hace que dos checkouts concurrentes bloqueen en el mismo
      // orden y no se traben entre sí (deadlock).
      const rows = await tx
        .select({
          id: plantas.id,
          precio: plantas.precio,
          discount: plantas.discount,
          stock: plantas.stock,
          habilitado: plantas.habilitado,
          visible: plantas.visible,
        })
        .from(plantas)
        .where(inArray(plantas.id, ids))
        .orderBy(plantas.id)
        .for("update");
      return rows.map((row) => ({
        id: row.id,
        price: Money.fromDecimal(row.precio),
        discountPercent: row.discount,
        stock: row.stock,
        enabled: Boolean(row.habilitado),
        visible: Boolean(row.visible),
      }));
    },
    async decreaseStock(lines) {
      for (const line of lines) {
        await tx
          .update(plantas)
          .set({ stock: sql`${plantas.stock} - ${line.quantity}` })
          .where(eq(plantas.id, line.plantId));
      }
    },
  },
  customers: {
    async create(customer) {
      const [result] = await tx.insert(clientes).values({
        nombre: customer.nombre,
        telefono: customer.telefono ?? null,
        direccion: customer.direccion,
      });
      return result.insertId;
    },
  },
  orders: {
    async create(order) {
      // Las fechas las pone MySQL, igual que el resto de la API, para no
      // depender de la zona horaria del proceso de Node.
      const [result] = await tx.insert(ordenes).values({
        fecha: sql`NOW()`,
        estado: "pendiente",
        estadoActualizado: sql`NOW()`,
        total: order.total.toDecimalString(),
        clientesId: order.customerId,
        direccionEntrega: order.deliveryAddress,
        detalleUbicacion: order.locationDetails ?? null,
        latitud: String(order.latitude),
        longitud: String(order.longitude),
        medioPago: order.paymentMethod,
        codigoSeguimiento: order.trackingCode,
      });
      await tx.insert(ordenDetalle).values(
        order.lines.map((line) => ({
          ordenesId: result.insertId,
          plantasId: line.plantId,
          cantidad: line.quantity,
          precioUnitario: line.unitPrice.toDecimalString(),
        })),
      );
      return result.insertId;
    },
  },
  events: createOrderEventLog(tx),
});
