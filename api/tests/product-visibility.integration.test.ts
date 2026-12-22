import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";

test("a hidden plant leaves the store but stays in the panel, and checkout rejects it", {
  skip: process.env.RUN_DB_TESTS !== "1",
}, async () => {
  const { default: pool } = await import("../src/config/database.js");
  const { plants } = await (await import("./helpers/catalog.js")).loadCatalog();
  const app = await (await import("./helpers/app.js")).loadApp();
  const { createAuthToken } = await import("./helpers/session.js");
  const { token } = await createAuthToken({ id: 1, user: "visibility-test" });
  const headers = { cookie: `auth_token=${token}`, "content-type": "application/json" };
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const customerName = `Visibilidad ${randomUUID()}`;
  const plant = await plants.create({ nombre: `Oculta ${randomUUID()}`, precio: 100, stock: 5 });
  const setVisible = (visible: unknown) => fetch(`${base}/api/productos/${plant.id}/visibilidad`, {
    method: "PATCH", headers, body: JSON.stringify({ visible }),
  });
  const inStore = async () => ((await (await fetch(`${base}/api/plantas/familia/AllPlants`)).json()) as { id: number }[])
    .some((card) => card.id === plant.id);
  try {
    assert.equal(await inStore(), true, "plants are visible by default");
    let response = await setVisible(false);
    assert.equal(response.status, 200, await response.clone().text());
    assert.deepEqual(await response.json(), { id: plant.id, visible: false });
    assert.equal(await inStore(), false);
    assert.equal((await fetch(`${base}/api/plantas/${plant.id}`)).status, 404);
    const edit = await (await fetch(`${base}/api/productos/${plant.id}/edicion`, { headers })).json() as { visible: boolean };
    assert.equal(edit.visible, false, "the panel still opens a hidden plant");
    const inventory = await (await fetch(`${base}/api/productos/inventario`, { headers })).json() as { id: number; visible: boolean }[];
    assert.equal(inventory.find((row) => row.id === plant.id)?.visible, false);

    response = await fetch(`${base}/api/ordenes/checkout`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        items: [{ plantId: plant.id, quantity: 1 }],
        customer: { nombre: customerName, telefono: "2657 55-1234", direccion: "Prueba", latitude: -33.3, longitude: -66.3 },
        paymentMethod: "efectivo",
      }),
    });
    assert.equal(response.status, 409);
    assert.match((await response.json()).error, /ya no está disponible/);
    assert.equal((await plants.findById(plant.id))?.stock, 5);

    assert.equal((await setVisible("no")).status, 400);
    assert.equal((await fetch(`${base}/api/productos/999999999/visibilidad`, {
      method: "PATCH", headers, body: JSON.stringify({ visible: true }),
    })).status, 404);
    assert.equal((await setVisible(true)).status, 200);
    assert.equal(await inStore(), true);
  } finally {
    await pool.execute("DELETE FROM clientes WHERE nombre = ?", [customerName]);
    await plants.delete(plant.id);
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await pool.end();
  }
});
