import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { AddressInfo } from "node:net";
import express from "express";
import { InProcessEventBus } from "../src/shared/infrastructure/events/in-process-event-bus.js";
import type { OrderEvent } from "../src/modules/orders/domain/order-events.js";
import { createOrderEventsHandler } from "../src/modules/orders/http/order-events.handler.js";

// Stream SSE sin base de datos: el handler con un bus propio y un ping corto.
const bus = new InProcessEventBus<OrderEvent>();
const app = express();
app.get("/eventos", createOrderEventsHandler(bus, 30));
const server = app.listen(0, "127.0.0.1");
await new Promise<void>((resolve) => server.once("listening", resolve));
const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/eventos`;
after(() => new Promise<void>((resolve) => server.close(() => resolve())));

/** Lee el stream hasta que el texto acumulado cumpla la condición. */
async function readUntil(reader: ReadableStreamDefaultReader<Uint8Array>, done: (text: string) => boolean) {
  const decoder = new TextDecoder();
  let text = "";
  while (!done(text)) {
    const chunk = await reader.read();
    if (chunk.done) break;
    text += decoder.decode(chunk.value, { stream: true });
  }
  return text;
}

const waitFor = async (condition: () => boolean) => {
  for (let i = 0; i < 100 && !condition(); i++) await new Promise((resolve) => setTimeout(resolve, 10));
  assert.ok(condition());
};

test("the stream sends order events as SSE, keeps the connection alive and cleans up on close", async () => {
  const controller = new AbortController();
  const response = await fetch(url, { signal: controller.signal });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/event-stream/);
  assert.equal(response.headers.get("cache-control"), "no-cache, no-transform");
  const reader = response.body!.getReader();

  assert.match(await readUntil(reader, (text) => text.includes("retry:")), /^retry: 3000\n\n/);
  await waitFor(() => bus.subscriberCount === 1);

  bus.publish({ type: "order.placed", orderId: 12, status: "pendiente" });
  bus.publish({ type: "order.status_changed", orderId: 12, from: "pendiente", to: "listo" });
  const text = await readUntil(reader, (received) => received.includes("order.status_changed"));
  assert.ok(text.includes('event: order.placed\ndata: {"orderId":12,"estado":"pendiente"}\n\n'));
  assert.ok(text.includes('event: order.status_changed\ndata: {"orderId":12,"estado":"listo","estadoAnterior":"pendiente"}\n\n'));

  assert.ok((await readUntil(reader, (received) => received.includes(": ping"))).includes(": ping\n\n"));

  controller.abort();
  await waitFor(() => bus.subscriberCount === 0);
});
