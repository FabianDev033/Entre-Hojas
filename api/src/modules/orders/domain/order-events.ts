import type { OrderStatus } from "./order.js";

/**
 * Lo que le pasó a una orden. Cada cambio queda guardado en el historial
 * (tabla `orden_eventos`) en la misma transacción que el cambio en sí.
 */
export type OrderEvent =
  | { type: "order.placed"; orderId: number; status: "pendiente" }
  | { type: "order.status_changed"; orderId: number; from: OrderStatus; to: OrderStatus };

/** Quién hizo el cambio: un administrador logueado, o nadie (el checkout es público). */
export interface OrderActor {
  userId: number;
}

export const orderPlaced = (orderId: number): OrderEvent => ({
  type: "order.placed",
  orderId,
  status: "pendiente",
});

export const orderStatusChanged = (orderId: number, from: OrderStatus, to: OrderStatus): OrderEvent => ({
  type: "order.status_changed",
  orderId,
  from,
  to,
});
