import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, test } from "node:test";
import { comboPreview, GET, plantPreview, previewHtml, type SharedCombo, type SharedPlant } from "../api/share-preview.ts";
import { discountedUnit, storeMoney } from "../src/utils/quantityOffer.ts";

const plant: SharedPlant = {
  nombre: "Marble Queen",
  familia: "Potus",
  precio: 12000,
  discount: 10,
  stock: 4,
  habilitado: true,
  imagenes: [
    { url: "https://fotos.test/miniatura.webp", tipo: "icon" },
    { url: "https://fotos.test/foto.webp", tipo: "detail" },
  ],
};
const combo: SharedCombo = {
  nombre: "Trío fácil",
  precio: 18000,
  disponibles: 0,
  portada: null,
  imagenes: [],
  plantas: [{ imagen: null }, { imagen: "https://fotos.test/lemon.webp" }],
};

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});
const answer = (status: number, body: unknown) => {
  const requested: string[] = [];
  globalThis.fetch = async (input) => {
    requested.push(String(input));
    return new Response(JSON.stringify(body), { status });
  };
  return requested;
};
const get = (query: string) => GET(new Request(`https://tienda.test/api/share-preview?${query}`));

test("la planta se comparte con su foto, su nombre y el precio con descuento", () => {
  const preview = plantPreview(plant);
  assert.equal(preview.title, "Potus Marble Queen");
  assert.equal(preview.image, "https://fotos.test/foto.webp");
  assert.match(preview.description, /10\.800/);
});

test("el precio es el mismo que muestra la ficha", () => {
  for (const [precio, discount] of [[4990, 15], [7000, 5], [1999.99, 33], [5000, 0]]) {
    const shown = storeMoney.format(discountedUnit(precio, discount));
    assert.ok(plantPreview({ ...plant, precio, discount }).description.startsWith(`${shown}.`));
  }
});

test("sin stock lo dice", () => {
  assert.match(plantPreview({ ...plant, stock: 0 }).description, /Sin stock/);
  assert.match(comboPreview(combo).description, /Sin stock/);
});

test("el combo sin portada usa la foto de una de sus plantas", () => {
  assert.equal(comboPreview(combo).image, "https://fotos.test/lemon.webp");
});

test("sin una foto con dirección completa va el logo", () => {
  const preview = plantPreview({ ...plant, imagenes: [{ url: "PotusMarbleQueen", tipo: "icon" }] });
  assert.match(previewHtml(preview, "https://tienda.test/detalle/8"), /og:image" content="https:\/\/tienda\.test\/pwa\/icon-512\.png"/);
});

test("un nombre con comillas o etiquetas no rompe el HTML", () => {
  const page = previewHtml({ title: `"><script>alert(1)</script>`, description: "a & b" }, "https://tienda.test/detalle/8");
  assert.ok(!page.includes("<script>"));
});

test("responde con la dirección de la ficha y pide el producto correcto", async () => {
  const requested = answer(200, plant);
  const response = await get("kind=detalle&id=8");
  assert.equal(response.status, 200);
  assert.match(await response.text(), /og:url" content="https:\/\/www\.entre-hojas\.com\/detalle\/8"/);
  assert.match(requested[0], /\/api\/plantas\/8$/);

  const combos = answer(200, combo);
  assert.equal((await get("kind=combo&id=1")).status, 200);
  assert.match(combos[0], /\/api\/combos\/1$/);
});

test("si el producto no existe, la API falla o el id no es un número, va la tienda", async () => {
  answer(404, {});
  assert.equal((await get("kind=detalle&id=9999")).status, 404);
  answer(500, {});
  assert.equal((await get("kind=detalle&id=8")).status, 502);
  const requested = answer(200, plant);
  const response = await get("kind=detalle&id=../admin");
  assert.equal(response.status, 404);
  assert.match(await response.text(), /<title>Entre Hojas<\/title>/);
  assert.equal(requested.length, 0);
});

test("la dirección vieja de Vercel lleva a la tienda, sin tocar el panel ni la API", () => {
  const { redirects } = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8")) as {
    redirects: { source: string; destination: string; has: { type: string; value: string }[] }[];
  };
  assert.equal(redirects.length, 1);
  const [{ source, destination, has }] = redirects;
  assert.deepEqual(has, [{ type: "host", value: "entre-hojas-ashen.vercel.app" }]);
  assert.equal(destination, "https://www.entre-hojas.com/:path");
  const moved = new RegExp(`^${source.replace(":path", "")}$`);
  for (const path of ["/", "/detalle/8", "/combo/1", "/categories/Potus", "/orden/abc", "/about"]) assert.match(path, moved);
  for (const path of ["/admin", "/admin/ordenes", "/admin-sw.js", "/admin.webmanifest", "/api/plantas/8", "/assets/index.js", "/pwa/icon-192.png", "/favicon.png"]) {
    assert.doesNotMatch(path, moved);
  }
});

test("vercel.json manda a la vista previa solo a los lectores de links", () => {
  const { rewrites } = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8")) as {
    rewrites: { source: string; destination: string; has?: { value: string }[] }[];
  };
  const rules = rewrites.filter(({ destination }) => destination.startsWith("/api/share-preview"));
  assert.equal(rules.length, 2);
  for (const rule of rules) {
    assert.ok(rewrites.indexOf(rule) < rewrites.findIndex(({ source }) => source === "/(.*)"));
    const reader = new RegExp(`^${rule.has?.[0].value}$`);
    assert.match("WhatsApp/2.23.20.0 A", reader);
    assert.match("facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)", reader);
    // Navegadores de personas, incluido el que abre Instagram adentro de la app.
    assert.doesNotMatch("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1", reader);
    assert.doesNotMatch("Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36 Instagram 350.0.0", reader);
  }
});
