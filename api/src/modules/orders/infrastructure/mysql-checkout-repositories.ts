import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { Money } from "../../../shared/domain/money.js";
import type { Transaction } from "../../../shared/infrastructure/mysql/db.js";
import { clientes, comboItems, combos, ofertas, ordenCombos, ordenDetalle, ordenes, plantas } from "../../../db/schema.js";
import type { CheckoutRepositories } from "../application/ports.js";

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
  combos: {
    async lockForSale(ids) {
      if (ids.length === 0) return [];
      // Mismo criterio que las plantas: bloquear en orden de id evita deadlocks.
      const rows = await tx
        .select({
          id: combos.id,
          nombre: combos.nombre,
          precio: combos.precio,
          visible: combos.visible,
          hasta: combos.hasta,
          cupo: combos.cupo,
        })
        .from(combos)
        .where(inArray(combos.id, ids))
        .orderBy(combos.id)
        .for("update");
      const items = rows.length
        ? await tx
            .select({ comboId: comboItems.comboId, plantId: comboItems.plantaId, quantity: comboItems.cantidad })
            .from(comboItems)
            .where(inArray(comboItems.comboId, rows.map((row) => row.id)))
            .orderBy(comboItems.comboId, comboItems.plantaId)
        : [];
      return rows.map((row) => ({
        id: row.id,
        name: row.nombre,
        price: Money.fromDecimal(row.precio),
        visible: Boolean(row.visible),
        endsOn: row.hasta,
        combosLeft: row.cupo,
        items: items
          .filter((item) => item.comboId === row.id)
          .map((item) => ({ plantId: item.plantId, quantity: item.quantity })),
      }));
    },
    async consumeCupos(lines) {
      for (const line of lines) {
        await tx
          .update(combos)
          .set({ cupo: sql`${combos.cupo} - ${line.quantity}` })
          .where(and(eq(combos.id, line.comboId), isNotNull(combos.cupo)));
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
    async findIdByTrackingCode(trackingCode) {
      const [order] = await tx
        .select({ id: ordenes.id })
        .from(ordenes)
        .where(eq(ordenes.codigoSeguimiento, trackingCode));
      return order?.id ?? null;
    },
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
        latitud: order.latitude == null ? null : String(order.latitude),
        longitud: order.longitude == null ? null : String(order.longitude),
        medioPago: order.paymentMethod,
        codigoSeguimiento: order.trackingCode,
      });
      if (order.lines.length) {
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
      }
      // Cada combo queda con nombre y precio copiados; sus plantas van a orden_detalle con
      // precio 0 y el id de la línea del combo (así cuentan en stock, ventas y avisos).
      for (const combo of order.combos) {
        const [line] = await tx.insert(ordenCombos).values({
          ordenId: result.insertId,
          comboId: combo.comboId,
          nombre: combo.name,
          cantidad: combo.quantity,
          precioUnitario: combo.unitPrice.toDecimalString(),
        });
        await tx.insert(ordenDetalle).values(
          combo.plants.map((plant) => ({
            ordenesId: result.insertId,
            plantasId: plant.plantId,
            cantidad: plant.quantity,
            precioUnitario: "0.00",
            ordenComboId: line.insertId,
          })),
        );
      }
      return result.insertId;
    },
  },
});
