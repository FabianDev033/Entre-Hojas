import assert from "node:assert/strict";
import { test } from "node:test";
import { Money } from "../../src/shared/domain/money.js";
import type { ComboForSale, PlantForSale } from "../../src/modules/orders/domain/order.js";
import { PlaceOrder, type PlaceOrderInput } from "../../src/modules/orders/application/place-order.js";
import type { CheckoutRepositories, CheckoutUnitOfWork, NewOrder } from "../../src/modules/orders/application/ports.js";
import type { OrderEvent } from "../../src/modules/orders/domain/order-events.js";

/**
 * Unidad de trabajo en memoria: aplica los cambios sobre una copia y solo los
 * confirma si el caso de uso termina sin error, igual que una transacción.
 */
class InMemoryCheckout implements CheckoutUnitOfWork {
  stock = new Map<number, number>();
  customers: string[] = [];
  orders: NewOrder[] = [];
  lockedIds: number[][] = [];
  consumedOffers: { offerId: number; packs: number }[] = [];
  lockedCombos: number[][] = [];
  cupos = new Map<number, number | null>();

  constructor(
    private readonly plants: PlantForSale[],
    private readonly combos: ComboForSale[] = [],
  ) {
    for (const plant of plants) this.stock.set(plant.id, plant.stock);
    for (const combo of combos) this.cupos.set(combo.id, combo.combosLeft);
  }

  async run<T>(work: (repositories: CheckoutRepositories) => Promise<T>): Promise<T> {
    const stock = new Map(this.stock);
    const customers = [...this.customers];
    const orders = [...this.orders];
    const consumed = [...this.consumedOffers];
    const cupos = new Map(this.cupos);
    const result = await work({
      combos: {
        lockForSale: async (ids) => {
          this.lockedCombos.push(ids);
          return this.combos
            .filter((combo) => ids.includes(combo.id))
            .map((combo) => ({ ...combo, combosLeft: cupos.get(combo.id)! }));
        },
        consumeCupos: async (lines) => {
          for (const line of lines) {
            const left = cupos.get(line.comboId);
            if (left !== null && left !== undefined) cupos.set(line.comboId, left - line.quantity);
          }
        },
      },
      plants: {
        lockForSale: async (ids) => {
          this.lockedIds.push(ids);
          return this.plants
            .filter((plant) => ids.includes(plant.id))
            .map((plant) => ({ ...plant, stock: stock.get(plant.id)! }));
        },
        decreaseStock: async (lines) => {
          for (const line of lines) stock.set(line.plantId, stock.get(line.plantId)! - line.quantity);
        },
        consumeOffers: async (lines) => {
          for (const line of lines) if (line.offer) consumed.push({ offerId: line.offer.id, packs: line.offer.packs });
        },
      },
      customers: {
        create: async (customer) => customers.push(customer.nombre),
      },
      orders: {
        findIdByTrackingCode: async (code) => orders.findIndex((order) => order.trackingCode === code) + 1 || null,
        create: async (order) => orders.push(order),
      },
    });
    this.stock = stock;
    this.customers = customers;
    this.orders = orders;
    this.consumedOffers = consumed;
    this.cupos = cupos;
    return result;
  }
}

/** Guarda lo publicado y, en el momento de publicar, si la transacción ya había confirmado. */
class RecordingNotifier {
  published: Array<{ event: OrderEvent; committed: boolean }> = [];
  constructor(private readonly store?: { orders: unknown[] }) {}
  publish(event: OrderEvent) {
    this.published.push({ event, committed: (this.store?.orders.length ?? 0) > 0 });
  }
}

const plants: PlantForSale[] = [
  { id: 1, price: Money.fromDecimal(7000), discountPercent: 5, stock: 3, enabled: true, visible: true },
  { id: 2, price: Money.fromDecimal(10000), discountPercent: 0, stock: 1, enabled: false, visible: true },
];

const input = (items: PlaceOrderInput["items"]): PlaceOrderInput => ({
  items,
  customer: { nombre: "Cliente", direccion: "Calle 1", latitude: -33.6, longitude: -65.4 },
  paymentMethod: "efectivo",
});

test("a valid checkout creates customer and order, decreases stock and returns the tracking code", async () => {
  const store = new InMemoryCheckout(plants);
  const notifier = new RecordingNotifier(store);
  const placeOrder = new PlaceOrder(store, () => "code-1", notifier);

  const result = await placeOrder.execute(input([{ plantId: 1, quantity: 1 }, { plantId: 1, quantity: 1 }]));

  assert.deepEqual(result, { orderId: 1, trackingCode: "code-1" });
  assert.deepEqual(store.lockedIds, [[1]], "repeated plants are locked once");
  assert.equal(store.stock.get(1), 1);
  assert.deepEqual(store.customers, ["Cliente"]);
  assert.equal(store.orders[0].total.toNumber(), 13300);
  assert.equal(store.orders[0].trackingCode, "code-1");
  assert.deepEqual(notifier.published, [
    { event: { type: "order.placed", orderId: 1, status: "pendiente" }, committed: true },
  ], "published once, after the commit");
});

test("sending the same checkout again returns the first order, without charging stock or notifying twice", async () => {
  const store = new InMemoryCheckout(plants);
  const notifier = new RecordingNotifier(store);
  const placeOrder = new PlaceOrder(store, () => "generated", notifier);
  const checkout = { ...input([{ plantId: 1, quantity: 3 }]), trackingCode: "from-client" };

  const first = await placeOrder.execute(checkout);
  // Ya no queda stock: el reintento tiene que encontrar la orden antes de validarlo.
  assert.deepEqual(await placeOrder.execute(checkout), first);
  assert.deepEqual(first, { orderId: 1, trackingCode: "from-client" });
  assert.equal(store.orders.length, 1);
  assert.deepEqual(store.customers, ["Cliente"]);
  assert.equal(store.stock.get(1), 0);
  assert.equal(notifier.published.length, 1);
});

test("a rejected checkout leaves no customer, order or stock change", async () => {
  const store = new InMemoryCheckout(plants);
  const notifier = new RecordingNotifier(store);
  const placeOrder = new PlaceOrder(store, () => "code-1", notifier);

  await assert.rejects(placeOrder.execute(input([{ plantId: 1, quantity: 1 }, { plantId: 2, quantity: 1 }])));

  assert.equal(store.stock.get(1), 3);
  assert.deepEqual(store.customers, []);
  assert.deepEqual(store.orders, []);
  assert.deepEqual(notifier.published, [], "nothing is announced for a rejected checkout");
});

test("a quantity offer prices the packs, consumes its quota and only applies while available", async () => {
  const offer = { id: 7, quantity: 3, packPrice: Money.fromDecimal(18000), active: true, endsOn: "2026-12-31", packsLeft: 1 };
  const store = new InMemoryCheckout([
    { id: 5, price: Money.fromDecimal(7000), discountPercent: 0, stock: 10, enabled: true, visible: true, offer },
  ]);
  const placeOrder = new PlaceOrder(store, () => "code-offer", new RecordingNotifier(), () => "2026-12-12");
  await placeOrder.execute(input([{ plantId: 5, quantity: 7 }]));
  const [order] = store.orders;
  // Cupo de 1 pack: 1 pack de $18.000 + 4 sueltas de $7.000.
  assert.equal(order.total.toNumber(), 46000);
  assert.equal(order.lines[0].offer?.packs, 1);
  assert.equal(order.lines[0].offer?.discount.toNumber(), 3000);
  assert.deepEqual(store.consumedOffers, [{ offerId: 7, packs: 1 }]);

  const expired = new PlaceOrder(store, () => "code-late", new RecordingNotifier(), () => "2027-01-01");
  await expired.execute(input([{ plantId: 5, quantity: 3 }]));
  assert.equal(store.orders[1].total.toNumber(), 21000, "after its end date the offer no longer applies");
  assert.equal(store.orders[1].lines[0].offer, null);
  assert.equal(store.consumedOffers.length, 1);
});

test("a combo locks its plants, decreases their stock and its quota, without the plants' offers", async () => {
  const offer = { id: 7, quantity: 2, packPrice: Money.fromDecimal(10000), active: true, endsOn: null, packsLeft: null };
  const store = new InMemoryCheckout(
    [
      { id: 1, price: Money.fromDecimal(7000), discountPercent: 0, stock: 5, enabled: true, visible: true, offer },
      // Oculta: se vende solo dentro del combo.
      { id: 3, price: Money.fromDecimal(12000), discountPercent: 0, stock: 2, enabled: true, visible: false },
    ],
    [
      {
        id: 9,
        name: "Combo navidad",
        price: Money.fromDecimal(15000),
        visible: true,
        endsOn: null,
        combosLeft: 3,
        items: [
          { plantId: 1, quantity: 1 },
          { plantId: 3, quantity: 1 },
        ],
      },
    ],
  );
  const placeOrder = new PlaceOrder(store, () => "code-combo", new RecordingNotifier(), () => "2026-12-13");

  await placeOrder.execute({ ...input([{ plantId: 1, quantity: 2 }]), combos: [{ comboId: 9, quantity: 2 }] });

  const [order] = store.orders;
  assert.deepEqual(store.lockedCombos, [[9]]);
  assert.deepEqual(store.lockedIds, [[1, 3]], "loose and combo plants are locked together");
  // 2 combos de $15.000 + 2 potus sueltos con su oferta 2x$10.000 (los del combo no cuentan para la oferta).
  assert.equal(order.total.toNumber(), 40000);
  assert.equal(order.lines[0].offer?.packs, 1);
  assert.deepEqual(order.combos[0].plants, [
    { plantId: 1, quantity: 2 },
    { plantId: 3, quantity: 2 },
  ]);
  assert.equal(store.stock.get(1), 1);
  assert.equal(store.stock.get(3), 0);
  assert.equal(store.cupos.get(9), 1);

  await assert.rejects(
    placeOrder.execute({ ...input([]), combos: [{ comboId: 9, quantity: 1 }] }),
    (error: Error & { code?: string }) => error.code === "INSUFFICIENT_STOCK",
    "the hidden plant ran out, so the combo is out of stock too",
  );
  assert.equal(store.orders.length, 1);
  assert.equal(store.cupos.get(9), 1);
});
