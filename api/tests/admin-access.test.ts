import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { AddressInfo } from "node:net";

// Exercise the real router and authentication without accessing a database.
process.env.DB_HOST = "127.0.0.1";
process.env.DB_NAME = "auth_test";
process.env.DB_USER = "auth_test";
process.env.JWT_SECRET = "local-auth-regression-test";

// Cada módulo resuelve sus casos de uso desde el container: se reemplazan por stubs.
const { container } = await import("../src/main/container.js");
const stub = (name: string) => async () => ({ handler: name });
Object.assign(container.placeOrder, { execute: stub("checkout") });
Object.assign(container.changeOrderStatus, { execute: stub("updateStatus") });
Object.assign(container.orderQueries, {
  list: stub("findAll"),
  getById: stub("findOrderDetailById"),
  getByTrackingCode: stub("findByTrackingCode"),
});
Object.assign(container.purchaseQueries, { list: stub("findAll"), getById: stub("findById") });
Object.assign(container.registerPurchase, { execute: stub("create") });
Object.assign(container.editPurchase, { execute: stub("update") });
Object.assign(container.voidPurchase, { execute: stub("cancel") });
Object.assign(container.catalogQueries, {
  cardsByFamily: stub("findByFamily"),
  getById: stub("findById"),
  getPublicById: stub("findById"),
  getForEdit: stub("findEditById"),
  inventory: stub("findAllInventory"),
  offers: stub("listOffers"),
  featuredOffer: stub("featuredOffer"),
});
Object.assign(container.saveOffer, { execute: stub("saveOffer") });
Object.assign(container.removeOffer, { execute: stub("removeOffer") });
Object.assign(container.createPlant, { execute: stub("createProduct") });
Object.assign(container.editPlant, { execute: stub("saveEdit") });
Object.assign(container.addStock, { execute: stub("updateStock") });
Object.assign(container.addStocks, { execute: stub("updateStocks") });
Object.assign(container.setPlantVisibility, { execute: stub("setVisibility") });
Object.assign(container.getDashboard, { execute: stub("getDashboard") });

const { default: app } = await import("../src/app.js");
const { createAuthToken } = await import("./helpers/session.js");
const server = app.listen(0, "127.0.0.1");
await new Promise<void>((resolve) => server.once("listening", resolve));
const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
after(() => new Promise<void>((resolve) => server.close(() => resolve())));

// Las compras validan el body antes de llegar al caso de uso: mandamos uno válido.
const purchase = {
  fecha: "2026-10-22",
  proveedor: "Vivero",
  version: 1,
  items: [{ tipo: "maceta", descripcion: "Maceta", cantidad: 1, precioUnitario: 100, plantaId: null }],
};

// El editor manda multipart con los datos en JSON.
const productForm = () => {
  const form = new FormData();
  form.append("datos", JSON.stringify({
    nombre: "Potus", precio: 100, discount: 0, etiqueta: "", etiquetas: [], familia: null, origen: null,
    tipo: null, iluminacion: null, resistencia: null, tamano: null, cuidado: null, descripcion: null,
    imagenesEliminadas: [], ...(stockField ? { stock: 1 } : {}),
  }));
  return form;
};
let stockField = false;

const protectedRoutes: [string, string, unknown?][] = [
  ["GET", "/compras"],
  ["POST", "/compras", purchase],
  ["GET", "/compras/1"],
  ["PATCH", "/compras/1", purchase],
  ["POST", "/compras/1/anular", { version: 1 }],
  ["GET", "/dashboard"],
  ["GET", "/ordenes"],
  ["GET", "/ordenes/1"],
  ["PATCH", "/ordenes/1/estado"],
  ["GET", "/productos/inventario"],
  ["PATCH", "/productos/1/stock", { cantidad: 1 }],
  ["PATCH", "/productos/stock", { cambios: [{ id: 1, cantidad: 1 }] }],
  ["PATCH", "/productos/1/visibilidad", { visible: false }],
  ["GET", "/productos/ofertas"],
  ["PUT", "/productos/1/oferta", { cantidad: 3, precio: 18000, activa: true }],
  ["DELETE", "/productos/1/oferta"],
  ["GET", "/productos/1/edicion"],
  ["PATCH", "/productos/1/edicion", "form"],
  ["POST", "/productos", "form"],
];

test("administrative endpoints reject missing or invalid sessions", async () => {
  for (const [method, path] of protectedRoutes) {
    for (const cookie of ["", "auth_token=invalid.session.token"]) {
      const response = await fetch(baseUrl + path, { method, headers: { cookie } });
      assert.equal(response.status, 401, `${method} ${path}`);
    }
  }
});

test("the order history and the live order stream require a session", async () => {
  for (const path of ["/ordenes/1/historial", "/ordenes/eventos"]) {
    for (const cookie of ["", "auth_token=invalid.session.token"]) {
      const response = await fetch(baseUrl + path, { headers: { cookie } });
      assert.equal(response.status, 401, path);
    }
  }
});

test("push subscription endpoints require a session", async () => {
  const routes: [string, string][] = [
    ["GET", "/push/clave-publica"],
    ["POST", "/push/suscripciones"],
    ["DELETE", "/push/suscripciones"],
    ["POST", "/push/prueba"],
  ];
  for (const [method, path] of routes) {
    for (const cookie of ["", "auth_token=invalid.session.token"]) {
      const response = await fetch(baseUrl + path, {
        method,
        headers: { cookie, "content-type": "application/json" },
        body: method === "GET" ? undefined : "{}",
      });
      assert.equal(response.status, 401, `${method} ${path}`);
    }
  }
});

test("a valid administrator session can reach the protected handlers", async () => {
  const { token } = createAuthToken({ id: 1, user: "admin-test" });
  for (const [method, path, body] of protectedRoutes) {
    stockField = method === "POST";
    const form = body === "form";
    const response = await fetch(baseUrl + path, {
      method,
      headers: form
        ? { cookie: `auth_token=${token}` }
        : { cookie: `auth_token=${token}`, "content-type": "application/json" },
      body: form ? productForm() : body === undefined ? undefined : JSON.stringify(body),
    });
    assert.ok([200, 201].includes(response.status), `${method} ${path}: ${response.status}`);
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
    ["GET", "/plantas/1", "findById"],
    ["GET", "/plantas/familia/interior", "findByFamily"],
    ["GET", "/plantas/ofertas/destacada", "featuredOffer"],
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

test("generic CRUD endpoints no longer exist", async () => {
  const { token } = createAuthToken({ id: 1, user: "admin-test" });
  const removed = [
    ["POST", "/ordenes"],
    ["PATCH", "/ordenes/1"],
    ["DELETE", "/ordenes/1"],
    ["GET", "/orden-detalles"],
    ["POST", "/orden-detalles"],
    ["DELETE", "/orden-detalles/1/1"],
    ["GET", "/plantas"],
    ["POST", "/plantas"],
    ["PATCH", "/plantas/1"],
    ["DELETE", "/plantas/1"],
    ["GET", "/productos"],
    ["GET", "/productos/1"],
    ["DELETE", "/productos/1"],
    ["GET", "/imagenes"],
    ["POST", "/imagenes"],
    ["GET", "/clientes"],
    ["POST", "/clientes"],
    ["PATCH", "/clientes/1"],
    ["DELETE", "/clientes/1"],
    ["GET", "/users"],
  ];
  for (const [method, path] of removed) {
    const anonymous = await fetch(baseUrl + path, { method });
    assert.equal(anonymous.status, 401, `${method} ${path} without session`);
    const admin = await fetch(baseUrl + path, { method, headers: { cookie: `auth_token=${token}` } });
    assert.equal(admin.status, 404, `${method} ${path} with session`);
  }
});
