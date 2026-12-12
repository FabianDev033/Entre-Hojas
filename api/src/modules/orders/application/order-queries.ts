import { orderErrors, type OrderStatus, type PaymentMethod } from "../domain/order.js";

export interface OrderItemView {
  plantId: number;
  nombre: string;
  familia: string | null;
  cantidad: number;
  precioUnitario: number;
  /** Packs cobrados a precio de oferta (0 = sin oferta). */
  packs: number;
  /** Ahorro de la oferta por cantidad en esta línea. */
  descuento: number;
  /** cantidad × precioUnitario − descuento. */
  subtotal: number;
}

/** Vista completa para el panel de administración. */
export interface OrderView {
  id: number;
  fecha: Date | null;
  estado: OrderStatus;
  estadoActualizado: Date | null;
  total: number;
  clientes_id: number;
  direccion: string | null;
  detalleUbicacion: string | null;
  latitud: number | null;
  longitud: number | null;
  medioPago: PaymentMethod | null;
  cliente: { nombre: string; telefono: string | null };
  items: OrderItemView[];
}

/** Una entrada del historial de la orden, de la más vieja a la más nueva. */
export interface OrderHistoryEntry {
  tipo: "creada" | "estado_cambiado";
  /** null en la creación, y en cambios viejos cargados antes de que existiera el historial. */
  estadoAnterior: OrderStatus | null;
  estadoNuevo: OrderStatus;
  /** Usuario del administrador que hizo el cambio; null si fue el checkout. */
  usuario: string | null;
  fecha: Date;
}

/** Lo que ve quien tiene el código de seguimiento: sin ids internos ni coordenadas. */
export type TrackingView = Pick<
  OrderView,
  "id" | "fecha" | "estado" | "total" | "direccion" | "medioPago" | "cliente" | "items"
>;

/**
 * Puerto de lectura. Las consultas no pasan por el dominio (no cambian nada),
 * así que el adaptador arma la vista directamente desde SQL.
 */
export interface OrderReadModel {
  list(): Promise<OrderView[]>;
  findById(id: number): Promise<OrderView | null>;
  findByTrackingCode(code: string): Promise<OrderView | null>;
  /** Historial de la orden; null si la orden no existe. */
  findHistory(id: number): Promise<OrderHistoryEntry[] | null>;
}

export class OrderQueries {
  constructor(private readonly readModel: OrderReadModel) {}

  list(): Promise<OrderView[]> {
    return this.readModel.list();
  }

  async getById(id: number): Promise<OrderView> {
    const order = await this.readModel.findById(id);
    if (!order) throw orderErrors.orderNotFound();
    return order;
  }

  async getHistory(id: number): Promise<OrderHistoryEntry[]> {
    const history = await this.readModel.findHistory(id);
    if (!history) throw orderErrors.orderNotFound();
    return history;
  }

  async getByTrackingCode(code: string): Promise<TrackingView> {
    const order = await this.readModel.findByTrackingCode(code);
    if (!order) throw orderErrors.orderNotFound();
    const { id, fecha, estado, total, direccion, medioPago, cliente, items } = order;
    return { id, fecha, estado, total, direccion, medioPago, cliente, items };
  }
}
