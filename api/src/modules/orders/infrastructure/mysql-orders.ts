import { asc, desc, eq, sql, type SQL } from "drizzle-orm";
import type { Database } from "../../../shared/infrastructure/mysql/db.js";
import { clientes, ordenDetalle, ordenes, plantas } from "../../../db/schema.js";
import type { OrderReadModel, OrderView } from "../application/order-queries.js";
import type { OrderStatusRepository } from "../application/change-order-status.js";
import type { OrderStatus } from "../domain/order.js";

const toNumber = (value: string | number | null) => (value === null ? null : Number(value));

export class MySqlOrders implements OrderReadModel, OrderStatusRepository {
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

  async setStatus(id: number, status: OrderStatus) {
    const [result] = await this.db
      .update(ordenes)
      .set({ estado: status, estadoActualizado: sql`NOW()` })
      .where(eq(ordenes.id, id));
    return result.affectedRows > 0;
  }

  /** Una sola consulta con joins; las filas (una por ítem) se agrupan por orden. */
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
        plantaNombre: plantas.nombre,
        plantaFamilia: plantas.familia,
      })
      .from(ordenes)
      .innerJoin(clientes, eq(clientes.id, ordenes.clientesId))
      .innerJoin(ordenDetalle, eq(ordenDetalle.ordenesId, ordenes.id))
      .innerJoin(plantas, eq(plantas.id, ordenDetalle.plantasId))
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
        };
        orders.set(row.id, order);
      }
      const precioUnitario = Number(row.precioUnitario);
      order.items.push({
        plantId: row.plantId,
        nombre: row.plantaNombre,
        familia: row.plantaFamilia,
        cantidad: row.cantidad,
        precioUnitario,
        subtotal: row.cantidad * precioUnitario,
      });
    }
    return [...orders.values()];
  }
}
