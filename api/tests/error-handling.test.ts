import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import { DrizzleQueryError } from "drizzle-orm";
import { createStubApp } from "./helpers/stub-app.js";
import { authErrors } from "../src/modules/auth/domain/auth.js";

const phone = "2657 55-1234";
const app = createStubApp({
  login: {
    execute: async (user: string, password: string) => {
      if (password !== "correcta") throw authErrors.invalidCredentials();
      return { user: { id: 1, user }, session: { token: "token", maxAge: 1000 } };
    },
  },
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

test("each login attempt leaves a line with user and IP, never the password", async (context) => {
  const accepted = context.mock.method(console, "info", () => {});
  const rejected = context.mock.method(console, "warn", () => {});
  const login = (password: string) => post("/auth/login", JSON.stringify({ user: "admin", password }));
  assert.equal((await login("incorrecta")).status, 401);
  assert.equal((await login("correcta")).status, 200);
  assert.deepEqual(rejected.mock.calls.map((call) => call.arguments), [
    ["Login rechazado:", { user: "admin", ip: "127.0.0.1", code: "invalid_credentials" }],
  ]);
  assert.deepEqual(accepted.mock.calls.map((call) => call.arguments), [["Login:", { user: "admin", ip: "127.0.0.1" }]]);
});

test("responses do not announce the framework", async () => {
  assert.equal((await fetch(`${baseUrl}/plantas/1`)).headers.get("x-powered-by"), null);
});
