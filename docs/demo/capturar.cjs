// Renueva las capturas y los GIF del README con la app corriendo en local y datos inventados.
// Uso (con `pnpm dev` levantado sobre una base recién sembrada con `pnpm db:seed`):
//   node docs/demo/capturar.cjs
// Variables opcionales: DEMO_URL (http://localhost:5173), DEMO_USER (admin), DEMO_PASSWORD
// (la SEED_ADMIN_PASSWORD de api/.env). Necesita Playwright con Chromium y ffmpeg en el PATH.
// No usar contra producción: crea órdenes, una oferta y cambia umbrales de stock.
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const { mkdtempSync, readdirSync, rmSync } = require("node:fs");
const { join, resolve } = require("node:path");
const { tmpdir } = require("node:os");

const BASE = process.env.DEMO_URL ?? "http://localhost:5173";
const USER = process.env.DEMO_USER ?? "admin";
const PASSWORD = process.env.DEMO_PASSWORD;
const OUT = resolve(__dirname, "../assets");
if (!PASSWORD) throw new Error("Definí DEMO_PASSWORD (la SEED_ADMIN_PASSWORD de api/.env).");
if (!/localhost|127\.0\.0\.1/.test(BASE)) throw new Error("Solo se corre contra una instalación local.");

const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const fakeCustomers = [
  ["Lucía Demo", "Av. Illia 1200, San Luis"],
  ["Tomás Ejemplo", "Belgrano 450, Villa Mercedes"],
  ["Carla Prueba", "Pringles 980, San Luis"],
  ["Martín Ficticio", "Rivadavia 77, Villa Mercedes"],
  ["Sofía Inventada", "Colón 1500, San Luis"],
  ["Diego Muestra", "Lavalle 320, Villa Mercedes"],
];

async function api(request, method, path, data) {
  const response = await request.fetch(`${BASE}/api${path}`, { method, data, headers: { origin: BASE } });
  if (!response.ok()) throw new Error(`${method} ${path}: ${response.status()} ${await response.text()}`);
  return response.json().catch(() => null);
}

function checkout(request, [nombre, direccion], items, paymentMethod = "efectivo") {
  return api(request, "POST", "/ordenes/checkout", {
    items: items.map(([plantId, quantity]) => ({ plantId, quantity })),
    customer: { nombre, direccion, telefono: "2650000000", latitude: -33.3, longitude: -66.33 },
    paymentMethod,
  });
}

/** Deja la base sembrada con datos que lucen en las capturas. Se puede correr más de una vez. */
async function prepare(request) {
  await api(request, "POST", "/auth/login", { user: USER, password: PASSWORD });
  await api(request, "PUT", "/productos/5/oferta", { cantidad: 3, precio: 25000, activa: true, destacada: true });
  for (const id of [4, 6]) {
    const plant = await api(request, "GET", `/productos/${id}/edicion`);
    const fields = ["nombre", "familia", "etiqueta", "origen", "tipo", "iluminacion", "resistencia", "tamano",
      "cuidado", "descripcion", "precio", "discount", "etiquetas", "petFriendly", "habilitado", "visible"];
    const datos = Object.fromEntries(fields.filter((key) => key in plant).map((key) => [key, plant[key] ?? ""]));
    datos.petFriendly = plant.petFriendly;
    datos.stockMinimo = plant.stock + 2;
    datos.imagenesEliminadas = [];
    const response = await request.fetch(`${BASE}/api/productos/${id}/edicion`, {
      method: "PATCH", headers: { origin: BASE }, multipart: { datos: JSON.stringify(datos) },
    });
    if (!response.ok()) throw new Error(`stock mínimo ${id}: ${await response.text()}`);
  }
  const orders = await api(request, "GET", "/ordenes");
  if ((Array.isArray(orders) ? orders.length : 0) > 6) return;
  const baskets = [[[5, 3]], [[9, 2], [12, 1]], [[7, 1]], [[2, 2], [13, 1]], [[8, 1]], [[14, 2]]];
  for (const [index, items] of baskets.entries()) {
    const { orderId } = await checkout(request, fakeCustomers[index], items, ["efectivo", "transferencia"][index % 2]);
    const flow = index < 4 ? ["listo", "enviado", "confirmado"] : index === 4 ? ["listo"] : [];
    for (const estado of flow) await api(request, "PATCH", `/ordenes/${orderId}/estado`, { estado });
  }
}

async function shot(context, path, name, viewport, { fullPage = false, before } = {}) {
  const page = await context.newPage();
  await page.setViewportSize(viewport);
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);
  if (before) await before(page);
  await page.screenshot({ path: join(OUT, `${name}.png`), fullPage });
  await page.close();
}

/** Graba un video con Playwright y lo pasa a GIF con paleta propia (más nítido y liviano). */
async function gif(browser, storageState, name, viewport, scenario, width) {
  const dir = mkdtempSync(join(tmpdir(), "entre-hojas-"));
  const context = await browser.newContext({ viewport, storageState, recordVideo: { dir, size: viewport } });
  const page = await context.newPage();
  await scenario(page, context);
  await context.close();
  const video = join(dir, readdirSync(dir).find((file) => file.endsWith(".webm")));
  const filters = `fps=12,scale=${width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", "0.6", "-i", video, "-vf", filters, join(OUT, `${name}.gif`)]);
  rmSync(dir, { recursive: true, force: true });
}

/** Un toque visible: mueve el mouse antes de clickear para que el GIF se entienda. */
async function tap(page, locator) {
  const box = await locator.boundingBox();
  if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
  await page.waitForTimeout(250);
  await locator.click();
}

(async () => {
  const browser = await chromium.launch();
  const admin = await browser.newContext();
  await prepare(admin.request);
  const storageState = await admin.storageState();
  const store = await browser.newContext();

  // Capturas fijas.
  await shot(store, "/", "tienda-inicio-desk", desktop);
  await shot(store, "/", "tienda-inicio-celu", phone);
  await shot(store, "/categories", "tienda-categorias-desk", desktop);
  await shot(store, "/detalle/5", "tienda-ficha-desk", desktop);
  await shot(admin, "/admin", "admin-dashboard-desk", desktop);
  await shot(admin, "/admin/ordenes", "admin-ordenes-desk", desktop);
  await shot(admin, "/admin/productos", "admin-productos-desk", desktop);
  await shot(admin, "/admin/ofertas", "admin-ofertas-desk", desktop);
  await shot(admin, "/admin", "admin-dashboard-celu", phone);
  await shot(admin, "/admin/ordenes", "admin-ordenes-celu", phone);
  await shot(admin, "/admin/productos", "admin-productos-celu", phone);

  // GIF 1: compra en el celu aprovechando la oferta por cantidad.
  await gif(browser, undefined, "demo-tienda", phone, async (page) => {
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    await page.mouse.wheel(0, 500);
    await page.waitForTimeout(900);
    await tap(page, page.getByRole("link", { name: /Monstera Deliciosa/ }).first());
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1200);
    await tap(page, page.getByRole("button", { name: /Elegir 3 unidades/ }));
    await page.waitForTimeout(900);
    await tap(page, page.getByRole("button", { name: /Agregar al carrito/ }));
    await page.waitForTimeout(1000);
    await tap(page, page.getByRole("link", { name: /Carrito/ }).last());
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(900);
    // En desarrollo (StrictMode) el carrito a veces arranca sin seleccionar: se marca para ver el total.
    const all = page.getByRole("button", { name: /Todos los productos/ });
    if ((await all.getAttribute("aria-pressed")) !== "true") await tap(page, all);
    await page.waitForTimeout(2200);
  }, 360);

  // GIF 2: una orden nueva entra sola al tablero (SSE) y avanza de estado.
  await gif(browser, storageState, "demo-ordenes-en-vivo", { width: 1280, height: 720 }, async (page, context) => {
    await page.goto(BASE + "/admin/ordenes", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2200);
    const { orderId } = await checkout(context.request, ["Valentina Demo", "Junín 640, San Luis"], [[11, 2], [3, 1]]);
    await page.waitForTimeout(2600);
    const expand = page.getByRole("button", { name: `Expandir orden ${orderId}` });
    await tap(page, expand);
    await page.waitForTimeout(2000);
    await tap(page, page.getByRole("button", { name: `Contraer orden ${orderId}` }));
    await page.waitForTimeout(600);
    // Se arrastra desde la manija (franja izquierda de la tarjeta) hasta la columna "Listo para envio".
    const from = await page.locator(`[data-order-id="${orderId}"]`).boundingBox();
    const to = await page.getByText("Listo para envio").first().boundingBox();
    if (from && to) {
      await page.mouse.move(from.x + 10, from.y + from.height / 2, { steps: 10 });
      await page.mouse.down();
      await page.mouse.move(from.x + 30, from.y + from.height / 2 + 10, { steps: 5 });
      await page.mouse.move(to.x + to.width / 2, to.y + 150, { steps: 30 });
      await page.waitForTimeout(400);
      await page.mouse.up();
    }
    await page.waitForTimeout(2200);
  }, 800);

  // GIF 3: el panel en el celu: inicio, productos con stock bajo y carga rápida de stock.
  await gif(browser, storageState, "demo-panel-celu", phone, async (page) => {
    await page.goto(BASE + "/admin", { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    await tap(page, page.getByRole("button", { name: "Mes pasado" }));
    await page.waitForTimeout(1200);
    await page.goto(BASE + "/admin/ordenes", { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    await page.goto(BASE + "/admin/productos", { waitUntil: "networkidle" });
    await page.waitForTimeout(1000);
    await tap(page, page.getByRole("button", { name: /Stock bajo/ }));
    await page.waitForTimeout(1500);
  }, 360);

  await browser.close();
  console.log(`Listo: capturas y GIF en ${OUT}`);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
