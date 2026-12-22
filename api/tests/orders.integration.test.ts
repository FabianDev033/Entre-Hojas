import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { test } from "node:test";

// Recorre el ciclo de una orden por HTTP contra MySQL real. Solo toca filas que crea.
test(
  "an order goes through checkout, admin listing, status changes and public tracking",
  { skip: process.env.RUN_DB_TESTS !== "1" },
  async () => {
    const { default: pool } = await import("../src/config/database.js");
    const { plants } = await (await import("./helpers/catalog.js")).loadCatalog();
    const app = await (await import("./helpers/app.js")).loadApp();
    const { createAuthToken } = await import("./helpers/session.js");
    const server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/ordenes`;
    const { token } = await createAuthToken({ id: 1, user: "orders-test" });
    const admin = { cookie: `auth_token=${token}`, "content-type": "application/json" };
    const customerName = `Cliente ${randomUUID()}`;
    const plant = await plants.create({ nombre: `Orden ${randomUUID()}`, precio: 1000, discount: 10, stock: 5 });
    try {
      let response = await fetch(`${base}/checkout`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          items: [{ plantId: plant.id, quantity: 2 }],
          customer: { nombre: customerName, telefono: "2657 55-1234", direccion: "Calle 1", detalleUbicacion: "timbre", latitude: -33.5, longitude: -65.5 },
          paymentMethod: "transferencia",
        }),
      });
      assert.equal(response.status, 201, await response.clone().text());
      const { orderId, trackingCode } = (await response.json()) as { orderId: number; trackingCode: string };

      response = await fetch(`${base}/${orderId}`, { headers: admin });
      const detail = await response.json();
      assert.equal(detail.estado, "pendiente");
      assert.equal(detail.total, 1800);
      assert.equal(detail.latitud, -33.5);
      assert.deepEqual(detail.items.map((item: { cantidad: number; precioUnitario: number; subtotal: number }) =>
        [item.cantidad, item.precioUnitario, item.subtotal]), [[2, 900, 1800]]);

      const list = (await (await fetch(base, { headers: admin })).json()) as { id: number }[];
      assert.ok(list.some((order) => order.id === orderId));

      // El panel abierto se entera del cambio por el stream SSE.
      const stream = new AbortController();
      const events = await fetch(`${base}/eventos`, { headers: admin, signal: stream.signal });
      assert.equal(events.status, 200);
      const reader = events.body!.getReader();
      await reader.read(); // "retry:": la suscripción ya está activa

      response = await fetch(`${base}/${orderId}/estado`, { method: "PATCH", headers: admin, body: JSON.stringify({ estado: "enviado" }) });
      assert.equal(response.status, 200);
      let received = "";
      while (!received.includes(`"orderId":${orderId}`)) received += new TextDecoder().decode((await reader.read()).value);
      assert.ok(received.includes(`event: order.status_changed\ndata: {"orderId":${orderId},"estado":"enviado","estadoAnterior":"pendiente"}`));
      stream.abort();
      const updated = await response.json();
      assert.equal(updated.estado, "enviado");
      assert.ok(updated.estadoActualizado);
      const setStatus = (id: number, estado: string) =>
        fetch(`${base}/${id}/estado`, { method: "PATCH", headers: admin, body: JSON.stringify({ estado }) });
      response = await setStatus(orderId, "listo");
      assert.equal(response.status, 409, "orders cannot go back");
      assert.match((await response.json()).error, /No se puede pasar/);
      assert.equal((await plants.findById(plant.id))?.stock, 3, "checkout took 2 units");
      response = await fetch(`${base}/${orderId}/estado`, { method: "PATCH", headers: admin, body: JSON.stringify({ estado: "entregado" }) });
      assert.equal(response.status, 400);
      response = await fetch(`${base}/999999999/estado`, { method: "PATCH", headers: admin, body: JSON.stringify({ estado: "listo" }) });
      assert.equal(response.status, 404);

      const tracking = await (await fetch(`${base}/seguimiento/${trackingCode}`)).json();
      assert.equal(tracking.estado, "enviado");
      assert.equal(tracking.latitud, undefined);
      assert.equal(tracking.clientes_id, undefined);
      assert.equal(tracking.cliente.telefono, "••• 1234");
      assert.equal(tracking.direccion, null, "sin ciudad no se muestra nada de la dirección");

      response = await setStatus(orderId, "cancelado");
      assert.equal(response.status, 200);
      assert.equal((await plants.findById(plant.id))?.stock, 5, "cancelling restores the units");
      response = await setStatus(orderId, "cancelado");
      assert.equal(response.status, 200);
      assert.equal((await plants.findById(plant.id))?.stock, 5, "cancelling twice restores once");
      response = await setStatus(orderId, "pendiente");
      assert.equal(response.status, 409, "cancelled orders are final");

      // Barrio sin nombres de calle: la dirección escrita se guarda tal cual y sin pin.
      response = await fetch(`${base}/checkout`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          items: [{ plantId: plant.id, quantity: 1 }],
          customer: { nombre: customerName, telefono: "2657 55-1234", direccion: "Mzna 4522 casa 18, B° Feliciano, Villa Mercedes" },
          paymentMethod: "efectivo",
        }),
      });
      assert.equal(response.status, 201, await response.clone().text());
      const manual = await (await fetch(`${base}/${((await response.json()) as { orderId: number }).orderId}`, { headers: admin })).json();
      assert.equal(manual.direccion, "Mzna 4522 casa 18, B° Feliciano, Villa Mercedes");
      assert.equal(manual.latitud, null);
      assert.equal(manual.longitud, null);
    } finally {
      await pool.execute("DELETE d FROM orden_detalle d JOIN ordenes o ON o.id = d.ordenes_id JOIN clientes c ON c.id = o.clientes_id WHERE c.nombre = ?", [customerName]);
      await pool.execute("DELETE o FROM ordenes o JOIN clientes c ON c.id = o.clientes_id WHERE c.nombre = ?", [customerName]);
      await pool.execute("DELETE FROM clientes WHERE nombre = ?", [customerName]);
      await plants.delete(plant.id);
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await pool.end();
    }
  },
);
