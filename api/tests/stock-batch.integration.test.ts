import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";

test("the stock screen saves several plants at once, all or nothing, and the inventory brings the card image", {
  skip: process.env.RUN_DB_TESTS !== "1",
}, async () => {
  const { default: pool } = await import("../src/config/database.js");
  const { plants } = await (await import("./helpers/catalog.js")).loadCatalog();
  const app = await (await import("./helpers/app.js")).loadApp();
  const { createAuthToken } = await import("./helpers/session.js");
  const { token } = await createAuthToken({ id: 1, user: "stock-batch-test" });
  const headers = { cookie: `auth_token=${token}`, "content-type": "application/json" };
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const first = await plants.create({ nombre: `Lote ${randomUUID()}`, precio: 100, stock: 0 });
  const second = await plants.create({ nombre: `Lote ${randomUUID()}`, precio: 100, stock: 3 });
  const save = (cambios: unknown) => fetch(`${base}/api/productos/stock`, {
    method: "PATCH", headers, body: JSON.stringify({ cambios }),
  });
  try {
    let response = await save([{ id: second.id, cantidad: 2 }, { id: first.id, cantidad: 6 }]);
    assert.equal(response.status, 200, await response.clone().text());
    assert.deepEqual(await response.json(), [{ id: first.id, stock: 6 }, { id: second.id, stock: 5 }]);

    response = await save([{ id: first.id, cantidad: 1 }, { id: 999_999_999, cantidad: 1 }]);
    assert.equal(response.status, 404);
    assert.equal((await plants.findById(first.id))?.stock, 6, "a failed batch saves nothing");

    assert.equal((await save([])).status, 400);
    assert.equal((await save([{ id: first.id, cantidad: 0 }])).status, 400);
    assert.equal((await fetch(`${base}/api/productos/stock`, {
      method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ cambios: [] }),
    })).status, 401);

    const inventory = await (await fetch(`${base}/api/productos/inventario`, { headers })).json() as
      { id: number; imagen: string | null }[];
    assert.equal(inventory.find((row) => row.id === first.id)?.imagen, null, "a plant without photos has no image");
  } finally {
    await plants.delete(first.id);
    await plants.delete(second.id);
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await pool.end();
  }
});
