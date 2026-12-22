import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import { DrizzleQueryError } from "drizzle-orm";
import { createStubApp } from "./helpers/stub-app.js";

const phone = "2657 55-1234";
const app = createStubApp({
  placeOrder: {
    execute: async () => {
      const cause = Object.assign(new Error(`Lock wait timeout: ${phone}`), { code: "ER_LOCK_WAIT_TIMEOUT", sql: phone });
      throw new DrizzleQueryError("insert into `clientes` values (?, ?)", ["Cliente", phone], cause);
    },
  },
});
const server = app.listen(0, "127.0.0.1");
await new Promise<void>((resolve) => server.once("listening", resolve));
const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
after(() => new Promise<void>((resolve) => server.close(() => resolve())));

const post = (path: string, body: string | Buffer, headers: Record<string, string> = {}) =>
  fetch(baseUrl + path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body });

test("malformed requests answer 4xx, without an error in the log", async (context) => {
  const log = context.mock.method(console, "error", () => {});
  const trailingBytes = Buffer.concat([gzipSync("{}"), Buffer.from("basura")]);
  assert.equal((await post("/auth/login", "{roto")).status, 400);
  assert.equal((await post("/auth/login", trailingBytes, { "content-encoding": "gzip" })).status, 400);
  assert.equal((await post("/auth/login", JSON.stringify({ user: "x".repeat(200_000) }))).status, 413);
  assert.equal((await fetch(`${baseUrl}/plantas/familia/%ff`)).status, 400);
  assert.equal(log.mock.callCount(), 0);
});

test("a failed query answers 500 and logs the code, never the customer's data", async (context) => {
  const log = context.mock.method(console, "error", () => {});
  const response = await post(
    "/ordenes/checkout",
    JSON.stringify({
      items: [{ plantId: 1, quantity: 1 }],
      customer: { nombre: "Cliente", telefono: phone, direccion: "Calle 1" },
      paymentMethod: "efectivo",
    }),
  );
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: "Internal server error." });
  const logged = JSON.stringify(log.mock.calls.map((call) => call.arguments));
  assert.match(logged, /ER_LOCK_WAIT_TIMEOUT.*insert into/);
  assert.doesNotMatch(logged, /55-1234|Cliente/);
});
