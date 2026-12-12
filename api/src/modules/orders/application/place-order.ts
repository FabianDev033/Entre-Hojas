import { mergeLines, priceOrder, type OrderLine, type PaymentMethod } from "../domain/order.js";
import { orderPlaced } from "../domain/order-events.js";
import { todayInStore } from "../../../shared/domain/store-date.js";
import type { CheckoutUnitOfWork, Customer, OrderNotifier } from "./ports.js";

export interface PlaceOrderInput {
  items: OrderLine[];
  customer: Customer & {
    detalleUbicacion?: string;
    latitude: number;
    longitude: number;
  };
  paymentMethod: PaymentMethod;
}

export interface PlaceOrderResult {
  orderId: number;
  trackingCode: string;
}

/**
 * Caso de uso del checkout. Todo ocurre en una transacción: si una planta no
 * se puede vender, no se crea el cliente ni la orden ni se toca el stock (ni el
 * cupo de las ofertas). La
 * orden nace con su primer evento en el historial, y se avisa recién después del commit.
 */
export class PlaceOrder {
  constructor(
    private readonly unitOfWork: CheckoutUnitOfWork,
    private readonly newTrackingCode: () => string,
    private readonly notifier: OrderNotifier,
    private readonly today: () => string = todayInStore,
  ) {}

  async execute(input: PlaceOrderInput): Promise<PlaceOrderResult> {
    const { result, event } = await this.unitOfWork.run(async ({ plants, customers, orders, events }) => {
      const ids = mergeLines(input.items).map((line) => line.plantId);
      const forSale = await plants.lockForSale(ids);
      const priced = priceOrder(
        input.items,
        new Map(forSale.map((plant) => [plant.id, plant])),
        this.today(),
      );

      const customerId = await customers.create({
        nombre: input.customer.nombre,
        telefono: input.customer.telefono,
        direccion: input.customer.direccion,
      });
      const trackingCode = this.newTrackingCode();
      const orderId = await orders.create({
        customerId,
        total: priced.total,
        deliveryAddress: input.customer.direccion,
        locationDetails: input.customer.detalleUbicacion,
        latitude: input.customer.latitude,
        longitude: input.customer.longitude,
        paymentMethod: input.paymentMethod,
        trackingCode,
        lines: priced.lines,
      });
      await plants.decreaseStock(priced.lines);
      await plants.consumeOffers(priced.lines);
      const event = orderPlaced(orderId);
      await events.record(event);
      return { result: { orderId, trackingCode }, event };
    });
    this.notifier.publish(event);
    return result;
  }
}
