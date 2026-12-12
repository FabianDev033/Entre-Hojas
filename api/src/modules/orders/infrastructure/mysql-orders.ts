import { asc, desc, eq, sql, type SQL } from "drizzle-orm";
import type { Database } from "../../../shared/infrastructure/mysql/db.js";
import { clientes, ordenDetalle, ordenEventos, ordenes, plantas, users } from "../../../db/schema.js";
import type { OrderHistoryEntry, OrderReadModel, OrderView } from "../application/order-queries.js";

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

  async findHistory(id: number): Promise<OrderHistoryEntry[] | null> {
    const [order] = await this.db.select({ id: ordenes.id }).from(ordenes).where(eq(ordenes.id, id));
    if (!order) return null;
    return this.db
      .select({
        tipo: ordenEventos.tipo,
        estadoAnterior: ordenEventos.estadoAnterior,
        estadoNuevo: ordenEventos.estadoNuevo,
        usuario: users.user,
        fecha: ordenEventos.fecha,
      })
      .from(ordenEventos)
      .leftJoin(users, eq(users.id, ordenEventos.usuarioId))
      .where(eq(ordenEventos.ordenId, id))
      .orderBy(asc(ordenEventos.fecha), asc(ordenEventos.id));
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
        packs: ordenDetalle.packs,
        descuento: ordenDetalle.descuento,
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
      const descuento = Number(row.descuento);
      order.items.push({
        plantId: row.plantId,
        nombre: row.plantaNombre,
        familia: row.plantaFamilia,
        cantidad: row.cantidad,
        precioUnitario,
        packs: row.packs,
        descuento,
        subtotal: Math.round((row.cantidad * precioUnitario - descuento) * 100) / 100,
      });
    }
    return [...orders.values()];
  }
}
