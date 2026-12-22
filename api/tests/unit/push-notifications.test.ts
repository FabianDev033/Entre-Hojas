import assert from "node:assert/strict";
import { test } from "node:test";
import type { OrderSummaries, PushSender, PushSubscriptions } from "../../src/modules/notifications/application/ports.js";
import { NotifyNewOrder } from "../../src/modules/notifications/application/notify-new-order.js";
import { PushDevices } from "../../src/modules/notifications/application/push-devices.js";
import {
  newOrderNotification,
  parsePushSubscription,
  type PushNotification,
  type PushSubscription,
} from "../../src/modules/notifications/domain/push.js";
import { orderPlaced, orderStatusChanged } from "../../src/modules/orders/domain/order-events.js";
import { pushConfig } from "../../src/config/push.js";
import { DomainError } from "../../src/shared/domain/domain-error.js";

const device = (name: string): PushSubscription => ({
  endpoint: `https://fcm.googleapis.com/${name}`,
  keys: { p256dh: `p256dh-${name}`, auth: `auth-${name}` },
});

class InMemorySubscriptions implements PushSubscriptions {
  saved = new Map<string, { subscription: PushSubscription; userId: number }>();
  async save(subscription: PushSubscription, userId: number) {
    this.saved.set(subscription.endpoint, { subscription, userId });
  }
  async remove(endpoint: string) {
    this.saved.delete(endpoint);
  }
  async find(endpoint: string) {
    return this.saved.get(endpoint)?.subscription ?? null;
  }
  async list() {
    return [...this.saved.values()].map((entry) => entry.subscription);
  }
}

/** Anota lo enviado. Los endpoints en `gone` ya no existen; los de `failing` tiran. */
class FakeSender implements PushSender {
  sent: { endpoint: string; notification: PushNotification }[] = [];
  constructor(
    private readonly gone = new Set<string>(),
    private readonly failing = new Set<string>(),
  ) {}
  async send(subscription: PushSubscription, notification: PushNotification) {
    if (this.failing.has(subscription.endpoint)) throw new Error("push service down");
    if (this.gone.has(subscription.endpoint)) return "gone" as const;
    this.sent.push({ endpoint: subscription.endpoint, notification });
    return "sent" as const;
  }
}

const orders: OrderSummaries = {
  find: async (id) => (id === 7 ? { id: 7, total: 45000, customerName: "Ana", plants: 3 } : null),
};

const quiet = async (work: () => Promise<void>) => {
  const original = console.error;
  console.error = () => {};
  try {
    await work();
  } finally {
    console.error = original;
  }
};

test("the new order notification shows the customer, total and plant count", () => {
  const notification = newOrderNotification({ id: 7, total: 45000, customerName: "Ana", plants: 3 });
  assert.equal(notification.title, "Nueva orden #7");
  assert.match(notification.body, /^Ana · \$\s?45\.000 · 3 plantas$/);
  assert.equal(notification.url, "/admin/ordenes");
  assert.equal(notification.tag, "orden-7");
  assert.match(newOrderNotification({ id: 8, total: 900, customerName: "Bea", plants: 1 }).body, /1 planta$/);
});

test("long names are cut so the total still fits in the notification", () => {
  const name = "María de los Ángeles Fernández Etcheverry";
  assert.match(
    newOrderNotification({ id: 7, total: 45000, customerName: name, plants: 3 }).body,
    /^María de los Ángeles… · \$\s?45\.000 · 3 plantas$/,
  );
});

test("a placed order notifies every subscribed device and drops the ones that are gone", async () => {
  const subscriptions = new InMemorySubscriptions();
  for (const name of ["pedro", "fabian", "old", "broken"]) await subscriptions.save(device(name), 1);
  const sender = new FakeSender(new Set([device("old").endpoint]), new Set([device("broken").endpoint]));

  await quiet(() => new NotifyNewOrder(subscriptions, sender, orders).handle(orderPlaced(7)));

  assert.deepEqual(sender.sent.map((entry) => entry.endpoint).sort(), [device("fabian").endpoint, device("pedro").endpoint]);
  assert.equal(sender.sent[0]!.notification.title, "Nueva orden #7");
  // La que ya no existe se borra; la que falló por otra cosa se queda para el próximo intento.
  assert.deepEqual([...subscriptions.saved.keys()].sort(), [device("broken"), device("fabian"), device("pedro")].map((d) => d.endpoint).sort());
});

test("status changes and missing orders send nothing, and failures never throw", async () => {
  const subscriptions = new InMemorySubscriptions();
  await subscriptions.save(device("pedro"), 1);
  const sender = new FakeSender();
  const notify = new NotifyNewOrder(subscriptions, sender, orders);

  await notify.handle(orderStatusChanged(7, "pendiente", "listo"));
  await notify.handle(orderPlaced(99));
  assert.equal(sender.sent.length, 0);

  const broken = new NotifyNewOrder(subscriptions, sender, { find: async () => Promise.reject(new Error("db down")) });
  await quiet(() => broken.handle(orderPlaced(7)));
});

test("push subscriptions from the browser are validated", () => {
  assert.deepEqual(parsePushSubscription({ ...device("pedro"), expirationTime: null }), device("pedro"));
  const invalid = [
    null,
    {},
    { ...device("pedro"), endpoint: "http://fcm.googleapis.com/x" },
    { ...device("pedro"), endpoint: "no es una url" },
    { ...device("pedro"), endpoint: `https://fcm.googleapis.com/${"x".repeat(500)}` },
    { endpoint: device("pedro").endpoint, keys: { p256dh: "con espacios", auth: "a" } },
    { endpoint: device("pedro").endpoint, keys: { p256dh: "abc" } },
  ];
  for (const input of invalid) {
    assert.throws(() => parsePushSubscription(input), (error) => error instanceof DomainError && error.kind === "invalid");
  }
});

test("push subscriptions only point to the browsers' push services", () => {
  const subscribe = (endpoint: string) => parsePushSubscription({ ...device("pedro"), endpoint }).endpoint;
  for (const endpoint of [
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/abc",
    "https://wns2-bl2p.notify.windows.com/w/?token=abc",
  ]) {
    assert.equal(subscribe(endpoint), endpoint);
  }
  for (const endpoint of [
    "https://127.0.0.1/x",
    "https://10.0.0.5/x",
    "https://mysql.railway.internal/x",
    "https://ajeno.example/x",
    "https://fcm.googleapis.com.ajeno.example/x",
    "https://ajeno.example/fcm.googleapis.com",
    "https://fcm.googleapis.com@127.0.0.1/x",
    "https://fcm.googleapis.com:3306/x",
  ]) {
    assert.throws(() => subscribe(endpoint), DomainError, endpoint);
  }
});

test("devices subscribe, get a test notification only if they are stored, and unsubscribe", async () => {
  const subscriptions = new InMemorySubscriptions();
  const sender = new FakeSender();
  const devices = new PushDevices(subscriptions, sender, "public-key");

  await devices.subscribe(device("pedro"), 3);
  assert.equal(subscriptions.saved.get(device("pedro").endpoint)?.userId, 3);

  await devices.sendTest(device("pedro").endpoint);
  assert.equal(sender.sent.length, 1);
  await assert.rejects(devices.sendTest(device("nadie").endpoint), (error: DomainError) => error.kind === "not_found");

  await devices.unsubscribe(device("pedro").endpoint);
  assert.equal(subscriptions.saved.size, 0);
});

test("without VAPID keys push is disabled", async () => {
  const devices = new PushDevices(new InMemorySubscriptions(), null, null);
  assert.equal(devices.publicKey, null);
  await assert.rejects(devices.subscribe(device("pedro"), 1), (error: DomainError) => error.code === "push_disabled");
  await assert.rejects(devices.sendTest(device("pedro").endpoint), (error: DomainError) => error.code === "push_disabled");
});

test("push config is all or nothing", () => {
  assert.equal(pushConfig({}), null);
  const full = { VAPID_PUBLIC_KEY: "pub", VAPID_PRIVATE_KEY: "priv", VAPID_SUBJECT: "mailto:a@b.com" };
  assert.deepEqual(pushConfig(full), { publicKey: "pub", privateKey: "priv", subject: "mailto:a@b.com" });
  assert.throws(() => pushConfig({ VAPID_PUBLIC_KEY: "pub" }), /VAPID_PRIVATE_KEY, VAPID_SUBJECT/);
});
