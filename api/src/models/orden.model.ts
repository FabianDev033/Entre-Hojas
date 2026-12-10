import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { BaseModel } from "./base.model.js";
import pool from "../config/database.js";
import { randomUUID } from "node:crypto";
export interface Orden {
  id: number;
  fecha: string | null;
  estado: string | null;
  estadoActualizado: string | null;
  total: number;
  clientes_id: number;
}

export const orderStatuses = [
  "pendiente",
  "listo",
  "enviado",
  "confirmado",
  "cancelado",
] as const;

export type OrderStatus = (typeof orderStatuses)[number];
export const paymentMethods = [
  "transferencia",
  "mercado_pago",
  "efectivo",
] as const;
export type PaymentMethod = (typeof paymentMethods)[number];
export interface OrdenItemInput {
  plantId: number;
  quantity: number;
}
export interface OrdenCheckoutInput {
  items: OrdenItemInput[];
  customer: {
    nombre: string;
    telefono?: string;
    direccion: string;
    detalleUbicacion?: string;
    latitude: number;
    longitude: number;
  };
  paymentMethod: PaymentMethod;
}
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

  async createFromCheckout(
    input: OrdenCheckoutInput,
  ): Promise<{ orderId: number; trackingCode: string }> {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const trackingCode = randomUUID();
      const items = Array.from(
        input.items.reduce((quantities, item) => {
          quantities.set(
            item.plantId,
            (quantities.get(item.plantId) ?? 0) + item.quantity,
          );
          return quantities;
        }, new Map<number, number>()),
      );
      let total = 0;
      const details: Array<{
        plantId: number;
        quantity: number;
        unitPrice: number;
      }> = [];
      for (const [plantId, quantity] of items) {
        const [rows] = await connection.execute<RowDataPacket[]>(
          ` SELECT id, precio, COALESCE(discount, 0) AS discount, stock, habilitado FROM plantas WHERE id = ? FOR UPDATE `,
          [plantId],
        );
        const plant = rows[0] as
          | { id: number; precio: number; discount: number; stock: number; habilitado: number }
          | undefined;
        if (!plant) {
          throw new Error("PLANT_NOT_FOUND");
        }
        if (!plant.habilitado) {
          throw new Error("PLANT_DISABLED");
        }
        if (plant.stock < quantity) {
          throw new Error("INSUFFICIENT_STOCK");
        }
        const unitPrice =
          Number(plant.precio) *
          (1 - Math.max(0, Number(plant.discount)) / 100);
        details.push({ plantId, quantity, unitPrice });
        total += unitPrice * quantity;
      }
      const [customerResult] = await connection.execute<ResultSetHeader>(
        ` INSERT INTO clientes (nombre, telefono, direccion) VALUES (?, ?, ?) `,
        [
          input.customer.nombre,
          input.customer.telefono ?? null,
          input.customer.direccion,
        ],
      );
      const [orderResult] = await connection.execute<ResultSetHeader>(
        ` INSERT INTO ordenes (fecha, estado, estado_actualizado, total, clientes_id, direccion_entrega, detalle_ubicacion, latitud, longitud, medio_pago, codigo_seguimiento) VALUES (NOW(), ?, NOW(), ?, ?, ?, ?, ?, ?, ?, ?) `,
        [
          "pendiente",
          total,
          customerResult.insertId,
          input.customer.direccion,
          input.customer.detalleUbicacion ?? null,
          input.customer.latitude,
          input.customer.longitude,
          input.paymentMethod,
          trackingCode,
        ],
      );
      for (const detail of details) {
        await connection.execute(
          ` INSERT INTO orden_detalle (plantas_id, ordenes_id, cantidad, \`precio unitario\`) VALUES (?, ?, ?, ?) `,
          [
            detail.plantId,
            orderResult.insertId,
            detail.quantity,
            detail.unitPrice,
          ],
        );
        await connection.execute(
          ` UPDATE plantas SET stock = stock - ? WHERE id = ? `,
          [detail.quantity, detail.plantId],
        );
      }
      await connection.commit();
      return { orderId: orderResult.insertId, trackingCode };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
  /** * Obtiene todas las órdenes junto con: * - cliente * - teléfono * - dirección * - plantas * - familia * - cantidades * - precios * * Todo en una única consulta SQL. */ async findAllWithDetails(): Promise<
    OrdenConsulta[]
  > {
    const [rows] = await pool.execute<OrdenJoinRow[]>(
      ` SELECT o.id, o.fecha, o.estado, o.estado_actualizado AS estadoActualizado, o.total, o.clientes_id, c.nombre AS cliente_nombre, c.telefono AS cliente_telefono, COALESCE(o.direccion_entrega, c.direccion) AS direccion, o.detalle_ubicacion AS detalleUbicacion, o.latitud, o.longitud, o.medio_pago AS medioPago, d.plantas_id AS plantId, d.cantidad AS cantidad, d.\`precio unitario\` AS precioUnitario, p.nombre AS planta_nombre, p.familia AS planta_familia FROM ordenes AS o INNER JOIN clientes AS c ON c.id = o.clientes_id INNER JOIN orden_detalle AS d ON d.ordenes_id = o.id INNER JOIN plantas AS p ON p.id = d.plantas_id ORDER BY o.fecha DESC, o.id DESC `,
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
      ` SELECT o.id, o.fecha, o.estado, o.estado_actualizado AS estadoActualizado, o.total, o.clientes_id, c.nombre AS cliente_nombre, c.telefono AS cliente_telefono, COALESCE(o.direccion_entrega, c.direccion) AS direccion, o.detalle_ubicacion AS detalleUbicacion, o.latitud, o.longitud, o.medio_pago AS medioPago, d.plantas_id AS plantId, d.cantidad AS cantidad, d.\`precio unitario\` AS precioUnitario, p.nombre AS planta_nombre, p.familia AS planta_familia FROM ordenes AS o INNER JOIN clientes AS c ON c.id = o.clientes_id INNER JOIN orden_detalle AS d ON d.ordenes_id = o.id INNER JOIN plantas AS p ON p.id = d.plantas_id WHERE o.id = ? ORDER BY d.plantas_id `,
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
