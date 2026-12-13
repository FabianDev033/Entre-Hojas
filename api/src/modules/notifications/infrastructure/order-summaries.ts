import type { OrderReadModel } from "../../orders/application/order-queries.js";
import type { OrderSummaries } from "../application/ports.js";

/** Resumen de la orden para el texto del aviso, a partir del read model de órdenes. */
export class OrderSummariesFromReadModel implements OrderSummaries {
  constructor(private readonly orders: OrderReadModel) {}

  async find(orderId: number) {
    const order = await this.orders.findById(orderId);
    if (!order) return null;
    const plants = order.items.reduce((total, item) => total + item.cantidad, 0);
    return { id: order.id, total: order.total, customerName: order.cliente.nombre, plants };
  }
}
