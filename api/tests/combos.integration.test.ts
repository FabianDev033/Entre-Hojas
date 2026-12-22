import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, unlink } from "node:fs/promises";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import type { ComboAdminView, ComboCardView } from "../src/modules/catalog/application/combo-queries.js";
import type { OrderView } from "../src/modules/orders/application/order-queries.js";

// Ciclo de un combo contra MySQL real: alta desde el panel con portada, tienda,
// checkout junto a plantas sueltas, cancelación que devuelve stock y cupo, y baja.
// Opt in with RUN_DB_TESTS=1. Solo toca filas que crea.
test("a combo is managed from the panel, sold with its plants' stock and restored on cancel", {
  skip: process.env.RUN_DB_TESTS !== "1",
}, async () => {
  const { default: pool } = await import("../src/config/database.js");
  const { plants } = await (await import("./helpers/catalog.js")).loadCatalog();
  const app = await (await import("./helpers/app.js")).loadApp();
  const { createAuthToken } = await import("./helpers/session.js");
  const { uploadsDirectory } = await import("../src/config/uploads.js");
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const { token } = await createAuthToken({ id: 1, user: "combos-test" });
  const auth = { cookie: `auth_token=${token}` };
  const admin = { ...auth, "content-type": "application/json" };
  const photo = new Blob(
    [await readFile(new URL("../../client/src/assets/images/potus/PotusVariegado.webp", import.meta.url))],
    { type: "image/webp" },
  );
  const customerName = `Combo ${randomUUID()}`;
  const potus = await plants.create({ nombre: `Potus combo ${randomUUID()}`, precio: 7000, stock: 5, discount: 10 });
  const monstera = await plants.create({ nombre: `Monstera combo ${randomUUID()}`, precio: 15000, stock: 2 });
  await pool.execute("UPDATE plantas SET visible = false WHERE id = ?", [monstera.id]);
  const urls: string[] = [];
  let comboId = 0;
  const form = (datos: object, cover = false) => {
    const body = new FormData();
    body.append("datos", JSON.stringify(datos));
    if (cover) body.append("miniatura", photo, "portada.webp");
    return body;
  };
  const datos = {
    nombre: "Combo navidad",
    descripcion: "Para regalar",
    precio: 18000,
    destacado: true,
    cupo: 3,
    plantas: [
      { plantId: potus.id, cantidad: 1 },
      { plantId: monstera.id, cantidad: 1 },
    ],
  };
  const storeCard = async () =>
    ((await (await fetch(`${base}/combos`)).json()) as ComboCardView[]).find((combo) => combo.id === comboId);
  const checkout = (body: object) =>
    fetch(`${base}/ordenes/checkout`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...body,
        customer: { nombre: customerName, telefono: "2657 55-1234", direccion: "Calle 1", latitude: -33.5, longitude: -65.5 },
        paymentMethod: "efectivo",
      }),
    });
  const stockOf = async (id: number) => (await plants.findById(id))?.stock;

  try {
    let response = await fetch(`${base}/productos/combos`, {
      method: "POST",
      headers: auth,
      body: form({ ...datos, plantas: [{ plantId: potus.id, cantidad: 1 }] }),
    });
    assert.equal(response.status, 400, "a single unit is not a combo");
    response = await fetch(`${base}/productos/combos`, { method: "POST", body: form(datos) });
    assert.equal(response.status, 401, "only the panel creates combos");

    response = await fetch(`${base}/productos/combos`, { method: "POST", headers: auth, body: form(datos, true) });
    assert.equal(response.status, 201, await response.clone().text());
    const created = (await response.json()) as ComboAdminView;
    comboId = created.id;
    assert.ok(created.portada);
    urls.push(created.portada!);
    // Potus con 10%: $6.300 + monstera $15.000.
    assert.equal(created.precioSuelto, 21300);
    assert.equal(created.disponibles, 2, "limited by the 2 monsteras");
    assert.equal(created.aLaVenta, true);

    const card = await storeCard();
    assert.ok(card, "a combo with a hidden plant is still sold");
    assert.equal(card.plantas.find((plant) => plant.plantId === monstera.id)?.visible, false);
    const featured = (await (await fetch(`${base}/combos/destacados`)).json()) as ComboCardView[];
    assert.ok(featured.some((combo) => combo.id === comboId));
    assert.equal((await fetch(`${base}/combos/${comboId}`)).status, 200);
    // Las plantas del combo lo muestran en su tarjeta y en su ficha.
    const potusCard = ((await (await fetch(`${base}/plantas/familia/AllPlants`)).json()) as { id: number; combo: { id: number } | null; label: string }[])
      .find((plant) => plant.id === potus.id);
    assert.equal(potusCard?.combo?.id, comboId);
    assert.equal(potusCard?.label, "oferta");
    const combosOfPotus = async () =>
      ((await (await fetch(`${base}/plantas/${potus.id}`)).json()) as { combos: { id: number }[] }).combos.map((combo) => combo.id);
    assert.ok((await combosOfPotus()).includes(comboId));

    // 1 combo + 2 potus sueltos: los sueltos llevan su 10%.
    response = await checkout({
      items: [{ plantId: potus.id, quantity: 2 }],
      combos: [{ comboId, quantity: 1 }],
    });
    assert.equal(response.status, 201, await response.clone().text());
    const { orderId } = (await response.json()) as { orderId: number };
    const order = (await (await fetch(`${base}/ordenes/${orderId}`, { headers: auth })).json()) as OrderView;
    assert.equal(order.total, 18000 + 2 * 6300);
    assert.equal(order.items.length, 1, "combo plants are not listed as loose items");
    assert.equal(order.items[0].cantidad, 2);
    assert.deepEqual(
      order.combos.map(({ nombre, cantidad, subtotal, plantas }) => ({
        nombre,
        cantidad,
        subtotal,
        plantas: plantas.map((plant) => [plant.plantId, plant.cantidad]),
      })),
      [{ nombre: "Combo navidad", cantidad: 1, subtotal: 18000, plantas: [[potus.id, 1], [monstera.id, 1]].sort((a, b) => a[0] - b[0]) }],
    );
    assert.equal(await stockOf(potus.id), 2);
    assert.equal(await stockOf(monstera.id), 1);
    assert.equal((await storeCard())?.disponibles, 1);

    // Un pedido con solo combos también aparece en la lista del panel.
    response = await checkout({ items: [], combos: [{ comboId, quantity: 1 }] });
    assert.equal(response.status, 201, await response.clone().text());
    const onlyCombo = (await response.json()) as { orderId: number };
    const list = (await (await fetch(`${base}/ordenes`, { headers: auth })).json()) as OrderView[];
    assert.deepEqual(list.find((row) => row.id === onlyCombo.orderId)?.items, []);
    assert.equal((await storeCard())?.disponibles, 0, "no monsteras left: the combo shows out of stock");
    assert.ok(!(await combosOfPotus()).includes(comboId), "a combo without stock is not offered on the plant");

    response = await checkout({ items: [], combos: [{ comboId, quantity: 1 }] });
    assert.equal(response.status, 409);

    response = await fetch(`${base}/ordenes/${onlyCombo.orderId}/estado`, {
      method: "PATCH",
      headers: admin,
      body: JSON.stringify({ estado: "cancelado" }),
    });
    assert.equal(response.status, 200, await response.clone().text());
    assert.equal(await stockOf(monstera.id), 1, "cancelling gives the plants back");
    const edit = (await (await fetch(`${base}/productos/combos/${comboId}`, { headers: auth })).json()) as ComboAdminView;
    assert.equal(edit.cupo, 2, "and the quota");

    response = await fetch(`${base}/productos/combos/${comboId}/visibilidad`, {
      method: "PATCH",
      headers: admin,
      body: JSON.stringify({ visible: false }),
    });
    assert.equal(response.status, 200);
    assert.equal(await storeCard(), undefined);
    assert.equal((await fetch(`${base}/combos/${comboId}`)).status, 404);
    response = await checkout({ items: [], combos: [{ comboId, quantity: 1 }] });
    assert.equal(response.status, 409, "a hidden combo cannot be bought");

    response = await fetch(`${base}/productos/combos/${comboId}`, {
      method: "PATCH",
      headers: auth,
      body: form({ ...datos, nombre: "Combo verano", visible: true, imagenesEliminadas: [edit.portadaId] }),
    });
    assert.equal(response.status, 200, await response.clone().text());
    const edited = (await response.json()) as ComboAdminView;
    assert.equal(edited.nombre, "Combo verano");
    assert.equal(edited.portada, null, "without a cover the store builds the collage");

    response = await fetch(`${base}/productos/combos/${comboId}`, { method: "DELETE", headers: auth });
    assert.equal(response.status, 204);
    const kept = (await (await fetch(`${base}/ordenes/${orderId}`, { headers: auth })).json()) as OrderView;
    assert.equal(kept.combos[0].nombre, "Combo navidad", "orders keep the combo after it is deleted");
    comboId = 0;
  } finally {
    const byCustomer = "JOIN ordenes o ON o.id = {t}.{col} JOIN clientes c ON c.id = o.clientes_id WHERE c.nombre = ?";
    await pool.execute(`DELETE d FROM orden_detalle d ${byCustomer.replace("{t}", "d").replace("{col}", "ordenes_id")}`, [customerName]);
    await pool.execute(`DELETE oc FROM orden_combos oc ${byCustomer.replace("{t}", "oc").replace("{col}", "orden_id")}`, [customerName]);
    await pool.execute("DELETE o FROM ordenes o JOIN clientes c ON c.id = o.clientes_id WHERE c.nombre = ?", [customerName]);
    await pool.execute("DELETE FROM clientes WHERE nombre = ?", [customerName]);
    if (comboId) {
      await pool.execute("DELETE FROM combo_imagenes WHERE combo_id = ?", [comboId]);
      await pool.execute("DELETE FROM combo_items WHERE combo_id = ?", [comboId]);
      await pool.execute("DELETE FROM combos WHERE id = ?", [comboId]);
    }
    await plants.delete(potus.id);
    await plants.delete(monstera.id);
    for (const url of urls) {
      if (/^\/uploads\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(url)) {
        await unlink(join(uploadsDirectory, url.slice("/uploads/".length))).catch(() => {});
      }
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await pool.end();
  }
});
