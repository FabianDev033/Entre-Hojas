import {
  mergeComboLines,
  mergeLines,
  priceOrder,
  stockDemand,
  type ComboLine,
  type OrderLine,
  type PaymentMethod,
} from "../domain/order.js";
import { orderPlaced } from "../domain/order-events.js";
import { todayInStore } from "../../../shared/domain/store-date.js";
import type { CheckoutUnitOfWork, Customer, OrderNotifier } from "./ports.js";

export interface PlaceOrderInput {
  items: OrderLine[];
  /** Combos del carrito (opcional: los clientes viejos mandan solo items). */
  combos?: ComboLine[];
  customer: Customer & {
    detalleUbicacion?: string;
    /** Van juntas o no van: sin pin la orden se entrega con la dirección escrita. */
    latitude?: number;
    longitude?: number;
  };
  paymentMethod: PaymentMethod;
}

export interface PlaceOrderResult {
  orderId: number;
  trackingCode: string;
}

/**
 * Caso de uso del checkout. Todo ocurre en una transacción: si una planta o un
 * combo no se puede vender, no se crea el cliente ni la orden ni se toca el stock
 * (ni el cupo de las ofertas o de los combos). La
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
    const { result, event } = await this.unitOfWork.run(async ({ plants, combos, customers, orders }) => {
      const comboLines = input.combos ?? [];
      const combosForSale = await combos.lockForSale(mergeComboLines(comboLines).map((line) => line.comboId));
      const comboPlants = combosForSale.flatMap((combo) => combo.items.map((item) => item.plantId));
      const ids = [...new Set([...mergeLines(input.items).map((line) => line.plantId), ...comboPlants])];
      const forSale = await plants.lockForSale(ids);
      const priced = priceOrder(
        input.items,
        new Map(forSale.map((plant) => [plant.id, plant])),
        this.today(),
        { lines: comboLines, forSale: new Map(combosForSale.map((combo) => [combo.id, combo])) },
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
        combos: priced.combos,
      });
      await plants.decreaseStock(stockDemand(priced));
      await plants.consumeOffers(priced.lines);
      await combos.consumeCupos(priced.combos);
      return { result: { orderId, trackingCode }, event: orderPlaced(orderId) };
    });
    this.notifier.publish(event);
    return result;
  }
}
