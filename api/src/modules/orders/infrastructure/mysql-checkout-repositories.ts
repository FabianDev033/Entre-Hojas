import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { Money } from "../../../shared/domain/money.js";
import type { Transaction } from "../../../shared/infrastructure/mysql/db.js";
import { clientes, ofertas, ordenDetalle, ordenes, plantas } from "../../../db/schema.js";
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
          offerId: ofertas.id,
          offerQuantity: ofertas.cantidad,
          offerPrice: ofertas.precio,
          offerActive: ofertas.activa,
          offerEndsOn: ofertas.hasta,
          offerPacksLeft: ofertas.cupo,
        })
        .from(plantas)
        .leftJoin(ofertas, eq(ofertas.plantaId, plantas.id))
        .where(inArray(plantas.id, ids))
        .orderBy(plantas.id)
        // Bloquea también la fila de la oferta: dos checkouts no gastan el mismo cupo.
        .for("update");
      return rows.map((row) => ({
        id: row.id,
        price: Money.fromDecimal(row.precio),
        discountPercent: row.discount,
        stock: row.stock,
        enabled: Boolean(row.habilitado),
        visible: Boolean(row.visible),
        offer:
          row.offerId === null
            ? null
            : {
                id: row.offerId,
                quantity: row.offerQuantity!,
                packPrice: Money.fromDecimal(row.offerPrice!),
                active: Boolean(row.offerActive),
                endsOn: row.offerEndsOn,
                packsLeft: row.offerPacksLeft,
              },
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
    async consumeOffers(lines) {
      for (const line of lines) {
        if (!line.offer) continue;
        await tx
          .update(ofertas)
          .set({ cupo: sql`${ofertas.cupo} - ${line.offer.packs}` })
          .where(and(eq(ofertas.id, line.offer.id), isNotNull(ofertas.cupo)));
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
          ofertaId: line.offer?.id ?? null,
          packs: line.offer?.packs ?? 0,
          descuento: line.offer?.discount.toDecimalString() ?? "0.00",
        })),
      );
      return result.insertId;
    },
  },
  events: createOrderEventLog(tx),
});
