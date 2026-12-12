import type { OrderEvent } from "../../orders/domain/order-events.js";
import { crossedLowStock } from "../../catalog/domain/plant.js";
import { lowStockNotification } from "../domain/push.js";
import { broadcast } from "./broadcast.js";
import type { PushSender, PushSubscriptions, SoldPlantsStock } from "./ports.js";

/**
 * Cuando una orden deja una planta con stock bajo, avisa al celular. El stock se
 * descuenta al hacer el pedido (no al confirmarlo), así que escucha "order.placed".
 * Solo avisa la venta que cruza el umbral, no cada venta de una planta que ya estaba baja.
 * Corre después del commit y nunca tira.
 */
export class NotifyLowStock {
  constructor(
    private readonly subscriptions: PushSubscriptions,
    private readonly sender: PushSender,
    private readonly soldPlants: SoldPlantsStock,
  ) {}

  async handle(event: OrderEvent): Promise<void> {
    if (event.type !== "order.placed") return;
    try {
      const plants = await this.soldPlants.forOrder(event.orderId);
      const low = plants.filter((plant) => crossedLowStock(plant.stock, plant.sold, plant.stockMinimo));
      await broadcast(this.subscriptions, this.sender, low.map(lowStockNotification));
    } catch (error) {
      console.error("No se pudieron mandar los avisos de stock bajo:", error);
    }
  }
}
