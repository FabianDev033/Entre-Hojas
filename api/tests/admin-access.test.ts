import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { AddressInfo } from "node:net";
import type { RequestHandler } from "express";

// Exercise the real router and authentication without accessing a database.
process.env.DB_HOST = "127.0.0.1";
process.env.DB_NAME = "auth_test";
process.env.DB_USER = "auth_test";
process.env.JWT_SECRET = "local-auth-regression-test";

const controllers = await Promise.all([
  import("../src/controllers/cliente.controller.js"),
  import("../src/controllers/dashboard.controller.js"),
  import("../src/controllers/imagen.controller.js"),
  import("../src/controllers/planta.controller.js"),
  import("../src/controllers/compra.controller.js"),
]);

for (const { default: controller } of controllers) {
  for (const name of Object.keys(controller)) {
    const handler: RequestHandler = (_request, response) => {
      response.json({ handler: name });
    };
    Object.assign(controller, { [name]: handler });
  }
}

// Orders already moved to ports and adapters: stub the use cases instead of controllers.
const { container } = await import("../src/main/container.js");
const stub = (name: string) => async () => ({ handler: name });
Object.assign(container.placeOrder, { execute: stub("checkout") });
Object.assign(container.changeOrderStatus, { execute: stub("updateStatus") });
Object.assign(container.orderQueries, {
  list: stub("findAll"),
  getById: stub("findOrderDetailById"),
  getByTrackingCode: stub("findByTrackingCode"),
});

const { default: app } = await import("../src/app.js");
const { createAuthToken } = await import("../src/utils/auth-token.js");
const server = app.listen(0, "127.0.0.1");
await new Promise<void>((resolve) => server.once("listening", resolve));
const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
after(() => new Promise<void>((resolve) => server.close(() => resolve())));

const protectedRoutes = [
  ["GET", "/compras"],
  ["POST", "/compras"],
  ["GET", "/compras/1"],
  ["PATCH", "/compras/1"],
  ["POST", "/compras/1/anular"],
  ["GET", "/dashboard"],
  ["GET", "/ordenes"],
  ["GET", "/ordenes/1"],
  ["PATCH", "/ordenes/1/estado"],
  ["GET", "/clientes"],
  ["GET", "/productos/inventario"],
  ["PATCH", "/productos/1/stock"],
  ["GET", "/productos/1/edicion"],
  ["PATCH", "/productos/1/edicion"],
  ["POST", "/plantas"],
  ["POST", "/productos"],
  ["PATCH", "/plantas/1"],
  ["DELETE", "/productos/1"],
  ["POST", "/imagenes"],
];

test("administrative endpoints reject missing or invalid sessions", async () => {
  for (const [method, path] of protectedRoutes) {
    for (const cookie of ["", "auth_token=invalid.session.token"]) {
      const response = await fetch(baseUrl + path, { method, headers: { cookie } });
      assert.equal(response.status, 401, `${method} ${path}`);
    }
  }
});

test("a valid administrator session can reach the protected handlers", async () => {
  const { token } = createAuthToken({ id: 1, user: "admin-test" });
  for (const [method, path] of protectedRoutes) {
    const response = await fetch(baseUrl + path, {
      method,
      headers: { cookie: `auth_token=${token}` },
    });
    assert.equal(response.status, 200, `${method} ${path}`);
    assert.ok((await response.json()).handler);
  }
});

test("expired sessions cannot load administrative data", async (context) => {
  context.mock.timers.enable({ apis: ["Date"], now: 0 });
  const { token } = createAuthToken({ id: 1, user: "admin-test" });
  context.mock.timers.reset();
  const response = await fetch(`${baseUrl}/ordenes`, {
    headers: { cookie: `auth_token=${token}` },
  });
  assert.equal(response.status, 401);
});

test("catalog, checkout and customer order pages remain public", async () => {
  const publicRoutes = [
    ["GET", "/plantas", "findAll"],
    ["GET", "/plantas/1", "findById"],
    ["GET", "/plantas/familia/interior", "findByFamily"],
    ["GET", "/productos", "findAll"],
    ["GET", "/productos/1", "findById"],
    ["GET", "/productos/familia/interior", "findByFamily"],
    ["GET", "/imagenes", "findAll"],
    ["GET", "/imagenes/1", "findById"],
    ["GET", "/ordenes/seguimiento/0b7c6f1e-2d3a-4b5c-8d9e-0f1a2b3c4d5e", "findByTrackingCode"],
  ];
  for (const [method, path, handler] of publicRoutes) {
    const response = await fetch(baseUrl + path, { method });
    assert.equal(response.status, 200, `${method} ${path}`);
    assert.deepEqual(await response.json(), { handler });
  }
  const checkout = await fetch(`${baseUrl}/ordenes/checkout`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      items: [{ plantId: 1, quantity: 1 }],
      customer: { nombre: "Cliente", direccion: "Calle 1", latitude: 0, longitude: 0 },
      paymentMethod: "efectivo",
    }),
  });
  assert.equal(checkout.status, 201, "POST /ordenes/checkout");
  assert.deepEqual(await checkout.json(), { handler: "checkout" });
});

test("generic order CRUD endpoints no longer exist", async () => {
  const { token } = createAuthToken({ id: 1, user: "admin-test" });
  const removed = [
    ["POST", "/ordenes"],
    ["PATCH", "/ordenes/1"],
    ["DELETE", "/ordenes/1"],
    ["GET", "/orden-detalles"],
    ["POST", "/orden-detalles"],
    ["DELETE", "/orden-detalles/1/1"],
  ];
  for (const [method, path] of removed) {
    const anonymous = await fetch(baseUrl + path, { method });
    assert.equal(anonymous.status, 401, `${method} ${path} without session`);
    const admin = await fetch(baseUrl + path, { method, headers: { cookie: `auth_token=${token}` } });
    assert.equal(admin.status, 404, `${method} ${path} with session`);
  }
});
