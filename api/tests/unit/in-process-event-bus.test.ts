import assert from "node:assert/strict";
import { test } from "node:test";
import { InProcessEventBus } from "../../src/shared/infrastructure/events/in-process-event-bus.js";

test("every subscriber gets the event until it unsubscribes", () => {
  const bus = new InProcessEventBus<number>();
  const a: number[] = [];
  const b: number[] = [];
  const stopA = bus.subscribe((event) => a.push(event));
  bus.subscribe((event) => b.push(event));
  bus.publish(1);
  stopA();
  bus.publish(2);
  assert.deepEqual(a, [1]);
  assert.deepEqual(b, [1, 2]);
  assert.equal(bus.subscriberCount, 1);
});

test("a failing subscriber does not stop the others nor the publisher", (t) => {
  t.mock.method(console, "error", () => {});
  const bus = new InProcessEventBus<string>();
  const received: string[] = [];
  bus.subscribe(() => {
    throw new Error("boom");
  });
  bus.subscribe((event) => received.push(event));
  assert.doesNotThrow(() => bus.publish("hola"));
  assert.deepEqual(received, ["hola"]);
});
