import type { OrderEvent } from "../../orders/domain/order-events.js";
import { newOrderNotification } from "../domain/push.js";
import { broadcast } from "./broadcast.js";
import type { OrderSummaries, PushSender, PushSubscriptions } from "./ports.js";

/**
 * Cuando entra una orden, manda un aviso a cada dispositivo suscripto.
 * Escucha el mismo bus que el stream SSE, así que corre después del commit.
 * Nunca tira: un aviso que no sale solo se registra en el log.
 */
export class NotifyNewOrder {
  constructor(
    private readonly subscriptions: PushSubscriptions,
    private readonly sender: PushSender,
    private readonly orders: OrderSummaries,
  ) {}

  async handle(event: OrderEvent): Promise<void> {
    if (event.type !== "order.placed") return;
    try {
      const order = await this.orders.find(event.orderId);
      if (!order) return;
      await broadcast(this.subscriptions, this.sender, [newOrderNotification(order)]);
    } catch (error) {
      console.error("No se pudieron mandar los avisos de la orden nueva:", error);
    }
  }
}
