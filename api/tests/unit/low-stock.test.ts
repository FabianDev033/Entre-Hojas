import assert from "node:assert/strict";
import { test } from "node:test";
import { crossedLowStock, isLowStock, plantDetails } from "../../src/modules/catalog/domain/plant.js";
import { parsePlantEdit } from "../../src/modules/catalog/http/plant.request.js";
import { NotifyLowStock } from "../../src/modules/notifications/application/notify-low-stock.js";
import type { PushSender, PushSubscriptions, SoldPlantStock } from "../../src/modules/notifications/application/ports.js";
import { lowStockNotification, type PushNotification, type PushSubscription } from "../../src/modules/notifications/domain/push.js";
import { orderPlaced, orderStatusChanged } from "../../src/modules/orders/domain/order-events.js";
import { Money } from "../../src/shared/domain/money.js";

test("low stock means the threshold or less, and a zero threshold turns it off", () => {
  assert.equal(isLowStock(2, 2), true);
  assert.equal(isLowStock(0, 2), true);
  assert.equal(isLowStock(3, 2), false);
  assert.equal(isLowStock(0, 0), false);
});

test("only the sale that crosses the threshold counts", () => {
  assert.equal(crossedLowStock(2, 1, 2), true, "3 -> 2");
  assert.equal(crossedLowStock(0, 5, 2), true, "5 -> 0");
  assert.equal(crossedLowStock(1, 1, 2), false, "was already low at 2");
  assert.equal(crossedLowStock(3, 1, 2), false, "still above the threshold");
  assert.equal(crossedLowStock(0, 1, 0), false, "alerts off");
});

const details = {
  nombre: "Potus", familia: null, precio: Money.fromCents(700000), discount: 0, etiqueta: null, etiquetas: [],
  origen: null, tipo: null, iluminacion: null, resistencia: null, tamano: null, cuidado: null, descripcion: null,
};

test("the low stock threshold is a non negative integer and is kept when the editor does not send it", () => {
  for (const stockMinimo of [0, 2, 50]) assert.equal(plantDetails({ ...details, stockMinimo }).stockMinimo, stockMinimo);
  for (const stockMinimo of [-1, 1.5, NaN, 2_147_483_648]) {
    assert.throws(() => plantDetails({ ...details, stockMinimo }), /stock bajo/);
  }
  const input = { ...details, precio: 7000, etiqueta: "", imagenesEliminadas: [] };
  assert.equal(parsePlantEdit({ ...input, stockMinimo: 3 }).details.stockMinimo, 3);
  assert.ok(!Object.hasOwn(parsePlantEdit(input).details, "stockMinimo"));
  for (const stockMinimo of ["2", null, true]) assert.throws(() => parsePlantEdit({ ...input, stockMinimo }), /stock bajo/);
});

test("the notification says how many are left and opens the low stock filter", () => {
  const low = lowStockNotification({ plantId: 4, nombre: "Monstera", stock: 2 });
  assert.equal(low.title, "Stock bajo: Monstera");
  assert.equal(low.body, "Quedan 2 unidades. Sumá stock cuando repongas.");
  assert.equal(low.url, "/admin/productos?filtro=stock-bajo");
  assert.equal(low.tag, "stock-bajo-4");
  assert.match(lowStockNotification({ plantId: 4, nombre: "Monstera", stock: 1 }).body, /^Queda 1 unidad\./);
  const out = lowStockNotification({ plantId: 4, nombre: "Monstera", stock: 0 });
  assert.equal(out.title, "Sin stock: Monstera");
  assert.match(out.body, /última/);
});

const device = (name: string): PushSubscription => ({
  endpoint: `https://push.example.com/${name}`,
  keys: { p256dh: `p256dh-${name}`, auth: `auth-${name}` },
});

function fakes(devices: PushSubscription[], gone = new Set<string>()) {
  const saved = new Map(devices.map((item) => [item.endpoint, item]));
  const subscriptions: PushSubscriptions = {
    save: async () => {},
    remove: async (endpoint) => void saved.delete(endpoint),
    find: async (endpoint) => saved.get(endpoint) ?? null,
    list: async () => [...saved.values()],
  };
  const sent: { endpoint: string; notification: PushNotification }[] = [];
  const sender: PushSender = {
    async send(subscription, notification) {
      if (gone.has(subscription.endpoint)) return "gone";
      sent.push({ endpoint: subscription.endpoint, notification });
      return "sent";
    },
  };
  return { saved, subscriptions, sender, sent };
}

const order: SoldPlantStock[] = [
  { plantId: 1, nombre: "Monstera", sold: 1, stock: 2, stockMinimo: 2 },
  { plantId: 2, nombre: "Potus", sold: 3, stock: 0, stockMinimo: 2 },
  { plantId: 3, nombre: "Ficus", sold: 1, stock: 1, stockMinimo: 2 },
  { plantId: 4, nombre: "Cactus", sold: 2, stock: 0, stockMinimo: 0 },
  { plantId: 5, nombre: "Helecho", sold: 1, stock: 9, stockMinimo: 2 },
];

test("a placed order alerts every device once per plant that just got low", async () => {
  const { subscriptions, sender, sent, saved } = fakes([device("pedro"), device("old")], new Set([device("old").endpoint]));
  const asked: number[] = [];
  const notify = new NotifyLowStock(subscriptions, sender, {
    forOrder: async (id) => (asked.push(id), order),
  });

  await notify.handle(orderPlaced(7));

  assert.deepEqual(asked, [7]);
  assert.deepEqual(sent.map((item) => item.notification.title), ["Stock bajo: Monstera", "Sin stock: Potus"]);
  assert.ok(sent.every((item) => item.endpoint === device("pedro").endpoint));
  assert.ok(!saved.has(device("old").endpoint), "a gone device is dropped");
});

test("status changes do not alert, and a failing lookup never throws", async () => {
  const { subscriptions, sender, sent } = fakes([device("pedro")]);
  let asked = false;
  await new NotifyLowStock(subscriptions, sender, {
    forOrder: async () => ((asked = true), order),
  }).handle(orderStatusChanged(7, "pendiente", "listo"));
  assert.equal(asked, false);

  const original = console.error;
  console.error = () => {};
  try {
    await new NotifyLowStock(subscriptions, sender, {
      forOrder: async () => {
        throw new Error("db down");
      },
    }).handle(orderPlaced(7));
  } finally {
    console.error = original;
  }
  assert.equal(sent.length, 0);
});
