import { mergeLines, priceOrder, type OrderLine, type PaymentMethod } from "../domain/order.js";
import { orderPlaced } from "../domain/order-events.js";
import type { CheckoutUnitOfWork, Customer } from "./ports.js";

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
 * se puede vender, no se crea el cliente ni la orden ni se toca el stock. La
 * orden nace con su primer evento en el historial.
 */
export class PlaceOrder {
  constructor(
    private readonly unitOfWork: CheckoutUnitOfWork,
    private readonly newTrackingCode: () => string,
  ) {}

  execute(input: PlaceOrderInput): Promise<PlaceOrderResult> {
    return this.unitOfWork.run(async ({ plants, customers, orders, events }) => {
      const ids = mergeLines(input.items).map((line) => line.plantId);
      const forSale = await plants.lockForSale(ids);
      const priced = priceOrder(input.items, new Map(forSale.map((plant) => [plant.id, plant])));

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
      await events.record(orderPlaced(orderId));
      return { orderId, trackingCode };
    });
  }
}
