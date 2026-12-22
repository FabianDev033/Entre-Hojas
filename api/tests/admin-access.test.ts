import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { AddressInfo } from "node:net";

// Ejercita el router y la autenticación reales, con casos de uso falsos y sin base.
const { createStubApp, sessions } = await import("./helpers/stub-app.js");
const app = createStubApp();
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
  ["PATCH", "/ordenes/1/estado", { estado: "listo" }],
  ["GET", "/productos/inventario"],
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

test("the live order stream requires a session", async () => {
  for (const path of ["/ordenes/eventos"]) {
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
  const { token } = await sessions.open({ id: 1, user: "admin-test" });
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

test("logging out closes that session on the server, not only in the browser", async () => {
  const stolen = await sessions.open({ id: 1, user: "admin-test" });
  const other = await sessions.open({ id: 1, user: "admin-test" });
  const request = (path: string, token: string, method = "GET") =>
    fetch(baseUrl + path, { method, headers: { cookie: `auth_token=${token}` } });
  assert.equal((await request("/auth/logout", stolen.token, "POST")).status, 204);
  assert.equal((await request("/ordenes", stolen.token)).status, 401);
  assert.equal((await request("/ordenes", other.token)).status, 200, "la sesión de otro dispositivo sigue abierta");
  assert.equal((await fetch(`${baseUrl}/auth/logout`, { method: "POST" })).status, 204, "salir sin sesión no falla");
});

test("catalog, checkout and customer order pages remain public", async () => {
  const publicRoutes = [
    ["GET", "/plantas/1", "catalogQueries.getPublicById"],
    ["GET", "/plantas/familia/interior", "catalogQueries.cardsByFamily"],
    ["GET", "/plantas/ofertas/destacada", "catalogQueries.featuredOffer"],
    ["GET", "/ordenes/seguimiento/0b7c6f1e-2d3a-4b5c-8d9e-0f1a2b3c4d5e", "orderQueries.getByTrackingCode"],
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
      customer: { nombre: "Cliente", telefono: "2657 55-1234", direccion: "Calle 1", latitude: 0, longitude: 0 },
      paymentMethod: "efectivo",
    }),
  });
  assert.equal(checkout.status, 201, "POST /ordenes/checkout");
  assert.deepEqual(await checkout.json(), { handler: "placeOrder.execute" });
});
