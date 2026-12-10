import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { BaseModel } from "./base.model.js";
import pool from "../config/database.js";
export interface Orden {
  id: number;
  fecha: string | null;
  estado: string | null;
  estadoActualizado: string | null;
  total: number;
  clientes_id: number;
}

export {
  orderStatuses,
  paymentMethods,
  type OrderStatus,
  type PaymentMethod,
} from "../modules/orders/domain/order.js";
import type { OrderStatus, PaymentMethod } from "../modules/orders/domain/order.js";
export interface OrdenDetalleConsulta {
  plantId: number;
  nombre: string;
  familia: string | null;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}
export interface OrdenConsulta extends Orden {
  direccion: string | null;
  detalleUbicacion: string | null;
  latitud: number | null;
  longitud: number | null;
  medioPago: PaymentMethod | null;
  cliente: { nombre: string; telefono: string | null };
  items: OrdenDetalleConsulta[];
}
/** Datos que ve quien tiene el código de seguimiento: sin ids internos ni coordenadas. */
export interface OrdenSeguimiento {
  id: number;
  fecha: string | null;
  estado: string | null;
  total: number;
  direccion: string | null;
  medioPago: PaymentMethod | null;
  cliente: { nombre: string; telefono: string | null };
  items: OrdenDetalleConsulta[];
}
interface OrdenJoinRow extends RowDataPacket {
  id: number;
  fecha: string | null;
  estado: string | null;
  estadoActualizado: string | null;
  total: number;
  clientes_id: number;
  cliente_nombre: string;
  cliente_telefono: string | null;
  direccion: string | null;
  detalleUbicacion: string | null;
  latitud: number | null;
  longitud: number | null;
  medioPago: PaymentMethod | null;
  plantId: number;
  planta_nombre: string;
  planta_familia: string | null;
  cantidad: number;
  precioUnitario: number;
}
class OrdenModel extends BaseModel<Orden> {
  protected readonly table = "ordenes";
  protected readonly fields = [
    "fecha",
    "estado",
    "total",
    "clientes_id",
  ] as const;

  async updateStatus(id: number, estado: OrderStatus): Promise<Orden | null> {
    const [result] = await pool.execute<ResultSetHeader>(
      "UPDATE ordenes SET estado = ?, estado_actualizado = NOW() WHERE id = ?",
      [estado, id],
    );
    if (result.affectedRows === 0) {
      return null;
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      "SELECT id, fecha, estado, estado_actualizado AS estadoActualizado, total, clientes_id FROM ordenes WHERE id = ?",
      [id],
    );
    return (rows[0] as Orden | undefined) ?? null;
  }

  /** * Obtiene todas las órdenes junto con: * - cliente * - teléfono * - dirección * - plantas * - familia * - cantidades * - precios * * Todo en una única consulta SQL. */ async findAllWithDetails(): Promise<
    OrdenConsulta[]
  > {
    const [rows] = await pool.execute<OrdenJoinRow[]>(
      ` SELECT o.id, o.fecha, o.estado, o.estado_actualizado AS estadoActualizado, o.total, o.clientes_id, c.nombre AS cliente_nombre, c.telefono AS cliente_telefono, COALESCE(o.direccion_entrega, c.direccion) AS direccion, o.detalle_ubicacion AS detalleUbicacion, o.latitud, o.longitud, o.medio_pago AS medioPago, d.plantas_id AS plantId, d.cantidad AS cantidad, d.precio_unitario AS precioUnitario, p.nombre AS planta_nombre, p.familia AS planta_familia FROM ordenes AS o INNER JOIN clientes AS c ON c.id = o.clientes_id INNER JOIN orden_detalle AS d ON d.ordenes_id = o.id INNER JOIN plantas AS p ON p.id = d.plantas_id ORDER BY o.fecha DESC, o.id DESC `,
    );
    const orders = new Map<number, OrdenConsulta>();
    for (const row of rows) {
      let order = orders.get(row.id);
      if (!order) {
        order = {
          id: Number(row.id),
          fecha: row.fecha,
          estado: row.estado,
          estadoActualizado: row.estadoActualizado,
          total: Number(row.total),
          clientes_id: Number(row.clientes_id),
          direccion: row.direccion,
          detalleUbicacion: row.detalleUbicacion,
          latitud: row.latitud === null ? null : Number(row.latitud),
          longitud: row.longitud === null ? null : Number(row.longitud),
          medioPago: row.medioPago,
          cliente: {
            nombre: row.cliente_nombre,
            telefono: row.cliente_telefono,
          },
          items: [],
        };
        orders.set(order.id, order);
      }
      const cantidad = Number(row.cantidad);
      const precioUnitario = Number(row.precioUnitario);
      order.items.push({
        plantId: Number(row.plantId),
        nombre: row.planta_nombre,
        familia: row.planta_familia,
        cantidad,
        precioUnitario,
        subtotal: cantidad * precioUnitario,
      });
    }
    return Array.from(orders.values());
  }
  async findOrderDetailById(id: number): Promise<OrdenConsulta | null> {
    const [rows] = await pool.execute<OrdenJoinRow[]>(
      ` SELECT o.id, o.fecha, o.estado, o.estado_actualizado AS estadoActualizado, o.total, o.clientes_id, c.nombre AS cliente_nombre, c.telefono AS cliente_telefono, COALESCE(o.direccion_entrega, c.direccion) AS direccion, o.detalle_ubicacion AS detalleUbicacion, o.latitud, o.longitud, o.medio_pago AS medioPago, d.plantas_id AS plantId, d.cantidad AS cantidad, d.precio_unitario AS precioUnitario, p.nombre AS planta_nombre, p.familia AS planta_familia FROM ordenes AS o INNER JOIN clientes AS c ON c.id = o.clientes_id INNER JOIN orden_detalle AS d ON d.ordenes_id = o.id INNER JOIN plantas AS p ON p.id = d.plantas_id WHERE o.id = ? ORDER BY d.plantas_id `,
      [id],
    );
    if (rows.length === 0) {
      return null;
    }
    const first = rows[0];
    const order: OrdenConsulta = {
      id: Number(first.id),
      fecha: first.fecha,
      estado: first.estado,
      estadoActualizado: first.estadoActualizado,
      total: Number(first.total),
      clientes_id: Number(first.clientes_id),
      direccion: first.direccion,
      detalleUbicacion: first.detalleUbicacion,
      latitud: first.latitud === null ? null : Number(first.latitud),
      longitud: first.longitud === null ? null : Number(first.longitud),
      medioPago: first.medioPago,
      cliente: {
        nombre: first.cliente_nombre,
        telefono: first.cliente_telefono,
      },
      items: [],
    };
    for (const row of rows) {
      const cantidad = Number(row.cantidad);
      const precioUnitario = Number(row.precioUnitario);
      order.items.push({
        plantId: Number(row.plantId),
        nombre: row.planta_nombre,
        familia: row.planta_familia,
        cantidad,
        precioUnitario,
        subtotal: cantidad * precioUnitario,
      });
    }
    return order;
  }
  async findByTrackingCode(code: string): Promise<OrdenSeguimiento | null> {
    const [rows] = await pool.execute<RowDataPacket[]>(
      "SELECT id FROM ordenes WHERE codigo_seguimiento = ?",
      [code],
    );
    if (rows.length === 0) {
      return null;
    }
    const order = await this.findOrderDetailById(Number(rows[0].id));
    if (!order) {
      return null;
    }
    return {
      id: order.id,
      fecha: order.fecha,
      estado: order.estado,
      total: order.total,
      direccion: order.direccion,
      medioPago: order.medioPago,
      cliente: order.cliente,
      items: order.items,
    };
  }
}
export default new OrdenModel();
