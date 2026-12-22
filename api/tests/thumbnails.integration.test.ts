import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import type { PlantEditView } from "../src/modules/catalog/application/catalog-queries.js";

// Opt in with RUN_DB_TESTS=1. Only creates and deletes its own plant and family.
test("the card uses the plant thumbnail and families get their own image", {
  skip: process.env.RUN_DB_TESTS !== "1",
}, async () => {
  const { default: pool } = await import("../src/config/database.js");
  const { plants } = await (await import("./helpers/catalog.js")).loadCatalog();
  const app = await (await import("./helpers/app.js")).loadApp();
  const { createAuthToken } = await import("./helpers/session.js");
  const { uploadsDirectory } = await import("../src/config/uploads.js");
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const { token } = await createAuthToken({ id: 1, user: "thumbnail-test" });
  const headers = { cookie: `auth_token=${token}` };
  const family = `Familia ${randomUUID()}`;
  const photo = new Blob(
    [await readFile(new URL("../../client/src/assets/images/potus/PotusVariegado.webp", import.meta.url))],
    { type: "image/webp" },
  );
  const urls: string[] = [];
  let plantId = 0;
  const input = {
    nombre: `Miniatura ${randomUUID()}`, precio: 100, discount: 0, etiqueta: null, etiquetas: [], familia: family,
    origen: null, tipo: null, iluminacion: null, resistencia: null, tamano: null, cuidado: null, descripcion: null,
    imagenesEliminadas: [] as number[],
  };
  const card = async () => ((await (await fetch(`${base}/api/plantas/familia/${encodeURIComponent(family)}`)).json()) as {
    id: number; image: string | null;
  }[]).find((row) => row.id === plantId);
  const storeFamily = async () => ((await (await fetch(`${base}/api/plantas/familias`)).json()) as {
    nombre: string; cantidad: number; imagen: string | null;
  }[]).find((row) => row.nombre === family);
  const familyImage = (method: "PUT" | "DELETE", name = family) => {
    const body = new FormData();
    if (method === "PUT") body.append("imagen", photo, "familia.webp");
    return fetch(`${base}/api/productos/familias/${encodeURIComponent(name)}/imagen`, { method, headers, body });
  };

  try {
    const body = new FormData();
    body.append("datos", JSON.stringify({ ...input, stock: 3 }));
    body.append("imagenes", photo, "galeria.webp");
    let response = await fetch(`${base}/api/productos`, { method: "POST", headers, body });
    assert.equal(response.status, 201, await response.clone().text());
    let plant = await response.json() as PlantEditView;
    plantId = plant.id;
    urls.push(...plant.imagenes.map((image) => image.url));
    assert.equal((await card())?.image, plant.imagenes[0].url, "without a thumbnail the card uses the first photo");

    const edit = new FormData();
    edit.append("datos", JSON.stringify(input));
    edit.append("miniatura", photo, "miniatura.webp");
    response = await fetch(`${base}/api/productos/${plantId}/edicion`, { method: "PATCH", headers, body: edit });
    assert.equal(response.status, 200, await response.clone().text());
    plant = await response.json() as PlantEditView;
    urls.push(...plant.imagenes.map((image) => image.url));
    const thumbnail = plant.imagenes.find((image) => image.tipo === "icon");
    assert.ok(thumbnail);
    assert.equal(plant.imagenes.filter((image) => image.tipo === "detail").length, 1);
    assert.equal((await card())?.image, thumbnail.url, "the card prefers the thumbnail");

    assert.deepEqual(await storeFamily(), { nombre: family, cantidad: 1, imagen: null });
    assert.equal((await familyImage("PUT", `Nadie ${randomUUID()}`)).status, 404);
    assert.equal((await fetch(`${base}/api/productos/familias/${encodeURIComponent(family)}/imagen`, { method: "PUT" })).status, 401);
    response = await familyImage("PUT");
    assert.equal(response.status, 200, await response.clone().text());
    const { imagen } = await response.json() as { imagen: string };
    urls.push(imagen);
    assert.equal((await storeFamily())?.imagen, imagen);
    const admin = await (await fetch(`${base}/api/productos/familias`, { headers })).json() as { nombre: string }[];
    assert.ok(admin.some((row) => row.nombre === family));
    assert.equal((await familyImage("DELETE")).status, 200);
    assert.equal((await storeFamily())?.imagen, null);
  } finally {
    await pool.execute("DELETE FROM familias WHERE nombre = ?", [family]);
    if (plantId) await plants.delete(plantId);
    for (const url of urls) {
      if (/^\/uploads\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(url)) {
        await unlink(join(uploadsDirectory, url.slice("/uploads/".length))).catch(() => {});
      }
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await pool.end();
  }
});
