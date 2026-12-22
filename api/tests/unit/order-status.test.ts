import assert from "node:assert/strict";
import { test } from "node:test";
import { DomainError } from "../../src/shared/domain/domain-error.js";
import type { OrderStatus } from "../../src/modules/orders/domain/order.js";
import { OrderQueries, type OrderReadModel, type OrderView } from "../../src/modules/orders/application/order-queries.js";
import {
  ChangeOrderStatus,
  type OrderStatusRepositories,
  type OrderStatusUnitOfWork,
} from "../../src/modules/orders/application/change-order-status.js";
import { canChangeStatus, isOrderStatus } from "../../src/modules/orders/domain/order.js";
import type { OrderEvent } from "../../src/modules/orders/domain/order-events.js";

const order = (id: number, estado: OrderStatus = "pendiente"): OrderView => ({
  id,
  fecha: new Date("2026-12-01T12:00:00Z"),
  estado,
  estadoActualizado: null,
  total: 7000,
  clientes_id: 3,
  direccion: "Mzna 4522 casa 18, B° Feliciano, Villa Mercedes",
  detalleUbicacion: "timbre 2",
  latitud: -33.6,
  longitud: -65.4,
  medioPago: "efectivo",
  cliente: { nombre: "Cliente", telefono: "2657 55-1234" },
  items: [{ plantId: 1, nombre: "Potus", familia: null, cantidad: 1, precioUnitario: 7000, subtotal: 7000 }],
  combos: [],
});

class InMemoryOrders implements OrderReadModel {
  orders = new Map([[1, order(1)]]);
  async list() {
    return [...this.orders.values()];
  }
  async findById(id: number) {
    return this.orders.get(id) ?? null;
  }
  async findByTrackingCode(code: string) {
    return code === "known" ? this.orders.get(1)! : null;
  }
}

/** Transacción en memoria: los cambios se aplican solo si el trabajo termina bien. */
class InMemoryStatusStore implements OrderStatusUnitOfWork {
  restoredFor: number[] = [];
  constructor(private readonly orders: InMemoryOrders) {}

  async run<T>(work: (repositories: OrderStatusRepositories) => Promise<T>): Promise<T> {
    const statuses = new Map([...this.orders.orders].map(([id, order]) => [id, order.estado]));
    const restored: number[] = [];
    const result = await work({
      orders: {
        lockStatus: async (id) => statuses.get(id) ?? null,
        setStatus: async (id, status) => void statuses.set(id, status),
      },
      stock: { restoreForOrder: async (id) => void restored.push(id) },
    });
    for (const [id, estado] of statuses) this.orders.orders.set(id, { ...this.orders.orders.get(id)!, estado });
    this.restoredFor.push(...restored);
    return result;
  }
}

const setup = (estado: OrderStatus = "pendiente") => {
  const orders = new InMemoryOrders();
  orders.orders.set(1, order(1, estado));
  const store = new InMemoryStatusStore(orders);
  const published: OrderEvent[] = [];
  const notifier = { publish: (event: OrderEvent) => void published.push(event) };
  return { orders, store, published, change: new ChangeOrderStatus(store, new OrderQueries(orders), notifier) };
};

const kind = (expected: string) => (error: unknown) => error instanceof DomainError && error.code === expected;

test("orders move forward, may skip steps, and never go back", () => {
  assert.ok(canChangeStatus("pendiente", "listo"));
  assert.ok(canChangeStatus("listo", "confirmado"), "pickup orders can skip enviado");
  assert.ok(!canChangeStatus("enviado", "listo"));
  assert.ok(!canChangeStatus("listo", "pendiente"));
});

test("confirmed and cancelled orders are final; anything else can be cancelled", () => {
  for (const from of ["pendiente", "listo", "enviado"] as const) assert.ok(canChangeStatus(from, "cancelado"));
  for (const to of ["pendiente", "listo", "enviado", "cancelado"] as const) assert.ok(!canChangeStatus("confirmado", to));
  for (const to of ["pendiente", "listo", "enviado", "confirmado"] as const) assert.ok(!canChangeStatus("cancelado", to));
});

test("a valid change returns the updated order without touching stock", async () => {
  const { change, store } = setup();
  assert.equal((await change.execute(1, "enviado")).estado, "enviado");
  assert.deepEqual(store.restoredFor, []);
});

test("each change is announced after the commit", async () => {
  const { change, published } = setup();
  await change.execute(1, "listo");
  await change.execute(1, "cancelado");
  const toListo = { type: "order.status_changed", orderId: 1, from: "pendiente", to: "listo" } as const;
  const toCancelado = { type: "order.status_changed", orderId: 1, from: "listo", to: "cancelado" } as const;
  assert.deepEqual(published, [toListo, toCancelado]);
});

test("cancelling restores the order's stock", async () => {
  const { change, store } = setup("listo");
  assert.equal((await change.execute(1, "cancelado")).estado, "cancelado");
  assert.deepEqual(store.restoredFor, [1]);
});

test("asking for the current status changes nothing and does not restore stock twice", async () => {
  const { change, store, published } = setup("cancelado");
  assert.equal((await change.execute(1, "cancelado")).estado, "cancelado");
  assert.deepEqual(store.restoredFor, []);
  assert.deepEqual(published, [], "no event when nothing changed");
});

test("invalid statuses, transitions and orders are rejected without changes", async () => {
  const { change, orders, store, published } = setup("enviado");
  // HTTP valida el estado con isOrderStatus antes de llamar al caso de uso.
  for (const status of ["entregado", "", 3, undefined]) assert.equal(isOrderStatus(status), false);
  await assert.rejects(change.execute(1, "listo"), kind("INVALID_STATUS_TRANSITION"));
  await assert.rejects(change.execute(99, "listo"), kind("ORDER_NOT_FOUND"));
  assert.equal(orders.orders.get(1)?.estado, "enviado");
  assert.deepEqual(store.restoredFor, []);
  assert.deepEqual(published, [], "and announce nothing");
});

test("the tracking view hides coordinates, location details, internal ids and full contact data", async () => {
  const queries = new OrderQueries(new InMemoryOrders());
  const view = await queries.getByTrackingCode("known");
  assert.deepEqual(Object.keys(view).sort(), ["cliente", "combos", "direccion", "estado", "fecha", "id", "items", "medioPago", "total"]);
  assert.deepEqual(view.cliente, { nombre: "Cliente", telefono: "••• 1234" });
  assert.equal(view.direccion, "Villa Mercedes");
  await assert.rejects(queries.getByTrackingCode("unknown"), kind("ORDER_NOT_FOUND"));
});
