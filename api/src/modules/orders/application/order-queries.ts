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

/** Combo vendido en la orden, con las plantas que hay que preparar. */
export interface OrderComboView {
  comboId: number;
  /** Nombre al momento de la compra. */
  nombre: string;
  cantidad: number;
  precioUnitario: number;
  /** cantidad × precioUnitario. */
  subtotal: number;
  /** Unidades de cada planta para todos los combos de la línea. */
  plantas: { plantId: number; nombre: string; familia: string | null; cantidad: number }[];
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
  /** Plantas sueltas. */
  items: OrderItemView[];
  combos: OrderComboView[];
}

/**
 * Lo que ve quien tiene el código de seguimiento. El link no vence y se puede
 * compartir: va sin ids internos ni coordenadas, con los últimos 4 dígitos del
 * teléfono y solo la ciudad de la dirección.
 */
export type TrackingView = Pick<
  OrderView,
  "id" | "fecha" | "estado" | "total" | "direccion" | "medioPago" | "cliente" | "items" | "combos"
>;

const maskPhone = (phone: string | null) => phone && `••• ${phone.replace(/\D/g, "").slice(-4)}`;

/** La ciudad, que el checkout pone después de la última coma ("Mzna 4522 casa 18, B° Feliciano, San Luis"). */
function cityOf(address: string | null) {
  const city = address?.includes(",") ? address.split(",").at(-1)!.trim() : "";
  return city && !/\d/.test(city) ? city : null;
}

/**
 * Puerto de lectura. Las consultas no pasan por el dominio (no cambian nada),
 * así que el adaptador arma la vista directamente desde SQL.
 */
export interface OrderReadModel {
  list(): Promise<OrderView[]>;
  findById(id: number): Promise<OrderView | null>;
  findByTrackingCode(code: string): Promise<OrderView | null>;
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

  async getByTrackingCode(code: string): Promise<TrackingView> {
    const order = await this.readModel.findByTrackingCode(code);
    if (!order) throw orderErrors.orderNotFound();
    const { id, fecha, estado, total, direccion, medioPago, cliente, items, combos } = order;
    return {
      id,
      fecha,
      estado,
      total,
      direccion: cityOf(direccion),
      medioPago,
      cliente: { nombre: cliente.nombre, telefono: maskPhone(cliente.telefono) },
      items,
      combos,
    };
  }
}
