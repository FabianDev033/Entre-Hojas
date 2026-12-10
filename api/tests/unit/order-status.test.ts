import assert from "node:assert/strict";
import { test } from "node:test";
import { DomainError } from "../../src/shared/domain/domain-error.js";
import type { OrderStatus } from "../../src/modules/orders/domain/order.js";
import { OrderQueries, type OrderReadModel, type OrderView } from "../../src/modules/orders/application/order-queries.js";
import { ChangeOrderStatus } from "../../src/modules/orders/application/change-order-status.js";

const order = (id: number, estado: OrderStatus = "pendiente"): OrderView => ({
  id,
  fecha: new Date("2026-12-01T12:00:00Z"),
  estado,
  estadoActualizado: null,
  total: 7000,
  clientes_id: 3,
  direccion: "Calle 1",
  detalleUbicacion: "timbre 2",
  latitud: -33.6,
  longitud: -65.4,
  medioPago: "efectivo",
  cliente: { nombre: "Cliente", telefono: "123" },
  items: [{ plantId: 1, nombre: "Potus", familia: null, cantidad: 1, precioUnitario: 7000, subtotal: 7000 }],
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
  async setStatus(id: number, status: OrderStatus) {
    const current = this.orders.get(id);
    if (!current) return false;
    this.orders.set(id, { ...current, estado: status });
    return true;
  }
}

const kind = (expected: string) => (error: unknown) => error instanceof DomainError && error.code === expected;

test("changing to a valid status returns the updated order", async () => {
  const orders = new InMemoryOrders();
  const change = new ChangeOrderStatus(orders, new OrderQueries(orders));
  assert.equal((await change.execute(1, "enviado")).estado, "enviado");
});

test("unknown statuses and orders are rejected", async () => {
  const orders = new InMemoryOrders();
  const change = new ChangeOrderStatus(orders, new OrderQueries(orders));
  for (const status of ["entregado", "", 3, undefined]) {
    await assert.rejects(change.execute(1, status), kind("INVALID_STATUS"));
  }
  await assert.rejects(change.execute(99, "listo"), kind("ORDER_NOT_FOUND"));
  assert.equal(orders.orders.get(1)?.estado, "pendiente");
});

test("the tracking view hides coordinates, location details and internal ids", async () => {
  const queries = new OrderQueries(new InMemoryOrders());
  const view = await queries.getByTrackingCode("known");
  assert.deepEqual(Object.keys(view).sort(), ["cliente", "direccion", "estado", "fecha", "id", "items", "medioPago", "total"]);
  await assert.rejects(queries.getByTrackingCode("unknown"), kind("ORDER_NOT_FOUND"));
});
