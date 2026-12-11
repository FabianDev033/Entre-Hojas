import type { OrderEvent } from "../../orders/domain/order-events.js";
import { newOrderNotification } from "../domain/push.js";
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
      const [order, devices] = await Promise.all([this.orders.find(event.orderId), this.subscriptions.list()]);
      if (!order || devices.length === 0) return;
      const notification = newOrderNotification(order);
      await Promise.all(
        devices.map(async (device) => {
          try {
            if ((await this.sender.send(device, notification)) === "gone") {
              await this.subscriptions.remove(device.endpoint);
            }
          } catch (error) {
            console.error("No se pudo mandar un aviso push:", error);
          }
        }),
      );
    } catch (error) {
      console.error("No se pudieron mandar los avisos de la orden nueva:", error);
    }
  }
}
