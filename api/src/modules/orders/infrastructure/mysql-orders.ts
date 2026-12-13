import { and, asc, desc, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import { Money } from "../../../shared/domain/money.js";
import type { Database } from "../../../shared/infrastructure/mysql/db.js";
import { clientes, ordenCombos, ordenDetalle, ordenes, plantas } from "../../../db/schema.js";
import type { OrderComboView, OrderReadModel, OrderView } from "../application/order-queries.js";

const toNumber = (value: string | number | null) => (value === null ? null : Number(value));

export class MySqlOrders implements OrderReadModel {
  constructor(private readonly db: Database) {}

  list() {
    return this.query();
  }

  async findById(id: number) {
    return (await this.query(eq(ordenes.id, id)))[0] ?? null;
  }

  async findByTrackingCode(code: string) {
    return (await this.query(eq(ordenes.codigoSeguimiento, code)))[0] ?? null;
  }

  /**
   * Órdenes con sus plantas sueltas en una consulta (una fila por ítem, agrupadas por
   * orden) y sus combos en otra. Una orden puede tener solo combos: los ítems van con left join.
   */
  private async query(where?: SQL): Promise<OrderView[]> {
    const rows = await this.db
      .select({
        id: ordenes.id,
        fecha: ordenes.fecha,
        estado: ordenes.estado,
        estadoActualizado: ordenes.estadoActualizado,
        total: ordenes.total,
        clienteId: ordenes.clientesId,
        clienteNombre: clientes.nombre,
        clienteTelefono: clientes.telefono,
        direccion: sql<string | null>`COALESCE(${ordenes.direccionEntrega}, ${clientes.direccion})`,
        detalleUbicacion: ordenes.detalleUbicacion,
        latitud: ordenes.latitud,
        longitud: ordenes.longitud,
        medioPago: ordenes.medioPago,
        plantId: ordenDetalle.plantasId,
        cantidad: ordenDetalle.cantidad,
        precioUnitario: ordenDetalle.precioUnitario,
        packs: ordenDetalle.packs,
        descuento: ordenDetalle.descuento,
        plantaNombre: plantas.nombre,
        plantaFamilia: plantas.familia,
      })
      .from(ordenes)
      .innerJoin(clientes, eq(clientes.id, ordenes.clientesId))
      .leftJoin(ordenDetalle, and(eq(ordenDetalle.ordenesId, ordenes.id), isNull(ordenDetalle.ordenComboId)))
      .leftJoin(plantas, eq(plantas.id, ordenDetalle.plantasId))
      .where(where)
      .orderBy(desc(ordenes.fecha), desc(ordenes.id), asc(ordenDetalle.plantasId));

    const orders = new Map<number, OrderView>();
    for (const row of rows) {
      let order = orders.get(row.id);
      if (!order) {
        order = {
          id: row.id,
          fecha: row.fecha,
          estado: row.estado,
          estadoActualizado: row.estadoActualizado,
          total: Number(row.total),
          clientes_id: row.clienteId,
          direccion: row.direccion,
          detalleUbicacion: row.detalleUbicacion,
          latitud: toNumber(row.latitud),
          longitud: toNumber(row.longitud),
          medioPago: row.medioPago,
          cliente: { nombre: row.clienteNombre, telefono: row.clienteTelefono },
          items: [],
          combos: [],
        };
        orders.set(row.id, order);
      }
      if (row.plantId === null) continue;
      const unitPrice = Money.fromDecimal(row.precioUnitario!);
      const discount = Money.fromDecimal(row.descuento!);
      order.items.push({
        plantId: row.plantId,
        nombre: row.plantaNombre!,
        familia: row.plantaFamilia,
        cantidad: row.cantidad!,
        precioUnitario: unitPrice.toNumber(),
        packs: row.packs!,
        descuento: discount.toNumber(),
        subtotal: unitPrice.times(row.cantidad!).subtract(discount).toNumber(),
      });
    }
    await this.attachCombos(orders);
    return [...orders.values()];
  }

  private async attachCombos(orders: Map<number, OrderView>) {
    if (orders.size === 0) return;
    const rows = await this.db
      .select({
        lineId: ordenCombos.id,
        orderId: ordenCombos.ordenId,
        comboId: ordenCombos.comboId,
        nombre: ordenCombos.nombre,
        cantidad: ordenCombos.cantidad,
        precioUnitario: ordenCombos.precioUnitario,
        plantId: ordenDetalle.plantasId,
        plantCantidad: ordenDetalle.cantidad,
        plantaNombre: plantas.nombre,
        plantaFamilia: plantas.familia,
      })
      .from(ordenCombos)
      .innerJoin(ordenDetalle, eq(ordenDetalle.ordenComboId, ordenCombos.id))
      .innerJoin(plantas, eq(plantas.id, ordenDetalle.plantasId))
      .where(inArray(ordenCombos.ordenId, [...orders.keys()]))
      .orderBy(asc(ordenCombos.id), asc(ordenDetalle.plantasId));
    const lines = new Map<number, OrderComboView>();
    for (const row of rows) {
      let line = lines.get(row.lineId);
      if (!line) {
        const unitPrice = Money.fromDecimal(row.precioUnitario);
        line = {
          comboId: row.comboId,
          nombre: row.nombre,
          cantidad: row.cantidad,
          precioUnitario: unitPrice.toNumber(),
          subtotal: unitPrice.times(row.cantidad).toNumber(),
          plantas: [],
        };
        lines.set(row.lineId, line);
        orders.get(row.orderId)?.combos.push(line);
      }
      line.plantas.push({
        plantId: row.plantId,
        nombre: row.plantaNombre,
        familia: row.plantaFamilia,
        cantidad: row.plantCantidad,
      });
    }
  }
}
