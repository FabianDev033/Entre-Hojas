import type { OrderStatus } from "./order.js";

/** Lo que le pasó a una orden. Se avisa al panel (SSE) y al celular (push). */
export type OrderEvent =
  | { type: "order.placed"; orderId: number; status: "pendiente" }
  | { type: "order.status_changed"; orderId: number; from: OrderStatus; to: OrderStatus };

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
