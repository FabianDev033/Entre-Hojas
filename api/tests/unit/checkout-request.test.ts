import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCheckoutRequest } from "../../src/modules/orders/http/checkout.request.js";

const body = (customer: Record<string, unknown>) => ({
  items: [{ plantId: 1, quantity: 1 }],
  customer: { nombre: "Cliente", telefono: "2657 55-1234", direccion: "Mzna 4522 casa 18, B° Feliciano, Villa Mercedes", ...customer },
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

test("the phone is required, with area code, so the delivery can be arranged by WhatsApp", () => {
  for (const telefono of [undefined, null, "", "   ", 2657551234, "55-1234", "sin número", "1".repeat(16), `2657551234${" ".repeat(50)}1`]) {
    assert.throws(() => parseCheckoutRequest(body({ telefono })), /WhatsApp/);
  }
  assert.equal(parseCheckoutRequest(body({ telefono: " 2657 55-1234 " })).customer.telefono, "2657 55-1234");
  assert.equal(parseCheckoutRequest(body({ telefono: "+54 9 2657 55-1234" })).customer.telefono, "+54 9 2657 55-1234");
});

test("name and location details fit in their columns", () => {
  const { customer } = parseCheckoutRequest(body({ nombre: ` ${"n".repeat(100)} `, detalleUbicacion: "d".repeat(255) }));
  assert.equal(customer.nombre.length, 100);
  assert.throws(() => parseCheckoutRequest(body({ nombre: "n".repeat(101) })), /hasta 100/);
  assert.throws(() => parseCheckoutRequest(body({ detalleUbicacion: "d".repeat(256) })), /hasta 255/);
});

test("the tracking code is optional and must be a UUID", () => {
  const trackingCode = "0b7c6f1e-2d3a-4b5c-8d9e-0f1a2b3c4d5e";
  assert.equal(parseCheckoutRequest({ ...body({}), trackingCode }).trackingCode, trackingCode);
  assert.equal(parseCheckoutRequest(body({})).trackingCode, undefined);
  for (const invalid of ["1", "", null, 7]) {
    assert.throws(() => parseCheckoutRequest({ ...body({}), trackingCode: invalid }), /trackingCode/);
  }
});
