import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { test } from "node:test";

// Ciclo de una oferta por cantidad contra MySQL real: alta desde el panel, tienda,
// checkout con cupo, cancelación que devuelve el cupo y baja. Solo toca filas que crea.
test("a quantity offer is managed from the panel, shown in the store and applied at checkout", {
  skip: process.env.RUN_DB_TESTS !== "1",
}, async () => {
  const { default: pool } = await import("../src/config/database.js");
  const { plants } = await (await import("./helpers/catalog.js")).loadCatalog();
  const app = await (await import("./helpers/app.js")).loadApp();
  const { createAuthToken } = await import("./helpers/session.js");
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const { token } = createAuthToken({ id: 1, user: "offers-test" });
  const admin = { cookie: `auth_token=${token}`, "content-type": "application/json" };
  const customerName = `Oferta ${randomUUID()}`;
  const plant = await plants.create({ nombre: `Potus oferta ${randomUUID()}`, precio: 7000, stock: 10 });
  const saveOffer = (offer: object) =>
    fetch(`${base}/productos/${plant.id}/oferta`, { method: "PUT", headers: admin, body: JSON.stringify(offer) });
  const card = async () =>
    ((await (await fetch(`${base}/plantas/familia/AllPlants`)).json()) as { id: number; offer: unknown }[])
      .find((row) => row.id === plant.id);
  const featured = async () => (await (await fetch(`${base}/plantas/ofertas/destacada`)).json()) as { plantId: number } | null;
  try {
    let response = await saveOffer({ cantidad: 3, precio: 21000, activa: true });
    assert.equal(response.status, 400, "a pack that is not cheaper is rejected");
    response = await saveOffer({ cantidad: 3, precio: 18000, activa: true, destacada: true, cupo: 1, extra: 1 });
    assert.equal(response.status, 400);

    response = await saveOffer({ cantidad: 3, precio: 18000, activa: true, destacada: true, cupo: 1, hasta: null });
    assert.equal(response.status, 200, await response.clone().text());
    const edit = (await response.json()) as { ofertaConfig: Record<string, unknown>; oferta: unknown };
    assert.deepEqual(edit.ofertaConfig, {
      cantidad: 3, precio: 18000, hasta: null, cupo: 1, activa: true, destacada: true, disponible: true,
    });
    assert.deepEqual((await card())?.offer, { quantity: 3, price: 18000 });
    assert.deepEqual(
      ((await (await fetch(`${base}/plantas/${plant.id}`)).json()) as { oferta: unknown }).oferta,
      { cantidad: 3, precio: 18000, hasta: null, cupo: 1 },
    );
    assert.equal((await featured())?.plantId, plant.id);
    const list = (await (await fetch(`${base}/productos/ofertas`, { headers: admin })).json()) as { plantId: number }[];
    assert.ok(list.some((row) => row.plantId === plant.id));

    // 7 unidades con cupo de 1 pack: 1 pack de $18.000 + 4 sueltas de $7.000.
    response = await fetch(`${base}/ordenes/checkout`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        items: [{ plantId: plant.id, quantity: 7 }],
        customer: { nombre: customerName, direccion: "Calle 1", latitude: -33.5, longitude: -65.5 },
        paymentMethod: "efectivo",
      }),
    });
    assert.equal(response.status, 201, await response.clone().text());
    const { orderId } = (await response.json()) as { orderId: number };
    const order = (await (await fetch(`${base}/ordenes/${orderId}`, { headers: admin })).json()) as {
      total: number; items: { cantidad: number; precioUnitario: number; packs: number; descuento: number; subtotal: number }[];
    };
    assert.equal(order.total, 46000);
    assert.deepEqual(order.items[0], { ...order.items[0], cantidad: 7, precioUnitario: 7000, packs: 1, descuento: 3000, subtotal: 46000 });

    assert.equal((await card())?.offer, null, "with the quota used up the store hides the offer");
    assert.equal(await featured(), null);
    const soldOut = (await (await fetch(`${base}/productos/${plant.id}/edicion`, { headers: admin })).json()) as {
      ofertaConfig: { cupo: number; disponible: boolean };
    };
    assert.deepEqual([soldOut.ofertaConfig.cupo, soldOut.ofertaConfig.disponible], [0, false]);

    response = await fetch(`${base}/ordenes/${orderId}/estado`, { method: "PATCH", headers: admin, body: JSON.stringify({ estado: "cancelado" }) });
    assert.equal(response.status, 200, await response.clone().text());
    assert.deepEqual((await card())?.offer, { quantity: 3, price: 18000 }, "cancelling gives the pack back");

    response = await saveOffer({ cantidad: 3, precio: 18000, activa: false });
    assert.equal(response.status, 200);
    assert.equal((await card())?.offer, null, "a paused offer is not shown");

    response = await fetch(`${base}/productos/${plant.id}/oferta`, { method: "DELETE", headers: admin });
    assert.equal(response.status, 200);
    assert.equal(((await response.json()) as { ofertaConfig: unknown }).ofertaConfig, null);
    response = await fetch(`${base}/productos/${plant.id}/oferta`, { method: "DELETE", headers: admin });
    assert.equal(response.status, 404);
  } finally {
    await pool.execute("DELETE e FROM orden_eventos e JOIN ordenes o ON o.id = e.orden_id JOIN clientes c ON c.id = o.clientes_id WHERE c.nombre = ?", [customerName]);
    await pool.execute("DELETE d FROM orden_detalle d JOIN ordenes o ON o.id = d.ordenes_id JOIN clientes c ON c.id = o.clientes_id WHERE c.nombre = ?", [customerName]);
    await pool.execute("DELETE o FROM ordenes o JOIN clientes c ON c.id = o.clientes_id WHERE c.nombre = ?", [customerName]);
    await pool.execute("DELETE FROM clientes WHERE nombre = ?", [customerName]);
    await pool.execute("DELETE FROM ofertas WHERE planta_id = ?", [plant.id]);
    await plants.delete(plant.id);
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await pool.end();
  }
});
