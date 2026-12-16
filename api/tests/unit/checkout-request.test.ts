import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCheckoutRequest } from "../../src/modules/orders/http/checkout.request.js";

const body = (customer: Record<string, unknown>) => ({
  items: [{ plantId: 1, quantity: 1 }],
  customer: { nombre: "Cliente", direccion: "Mzna 4522 casa 18, B° Feliciano, Villa Mercedes", ...customer },
  paymentMethod: "efectivo",
});

test("an address written by hand (no pin) is accepted as is, without coordinates", () => {
  const { customer } = parseCheckoutRequest(body({}));
  assert.equal(customer.direccion, "Mzna 4522 casa 18, B° Feliciano, Villa Mercedes");
  assert.equal(customer.latitude, undefined);
  assert.equal(customer.longitude, undefined);
  assert.equal(parseCheckoutRequest(body({ latitude: null, longitude: null })).customer.latitude, undefined);
});

test("a pin keeps its coordinates", () => {
  const { customer } = parseCheckoutRequest(body({ latitude: -33.69, longitude: -65.47 }));
  assert.equal(customer.latitude, -33.69);
  assert.equal(customer.longitude, -65.47);
});

test("coordinates go together and must be valid", () => {
  for (const coords of [{ latitude: -33.6 }, { longitude: -65.4 }, { latitude: 91, longitude: 0 }, { latitude: "-33", longitude: "-65" }]) {
    assert.throws(() => parseCheckoutRequest(body(coords)), /latitude and longitude/);
  }
  assert.throws(() => parseCheckoutRequest(body({ direccion: "x".repeat(301) })), /too long/);
});
