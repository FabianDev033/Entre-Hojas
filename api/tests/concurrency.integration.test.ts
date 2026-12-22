import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

// Carreras que resuelven los bloqueos FOR UPDATE de MySQL. Corren los casos de
// uso en paralelo contra la base real (sin HTTP). Solo tocan filas que crean.
test("two buyers race for the last unit and a double cancel restores stock once", { skip: process.env.RUN_DB_TESTS !== "1" }, async () => {
  const { default: pool } = await import("../src/config/database.js");
  const { container } = await import("../src/main/container.js");
  const { plants } = await (await import("./helpers/catalog.js")).loadCatalog();
  const customerName = `Concurrencia ${randomUUID()}`;
  const plant = await plants.create({ nombre: `Última ${randomUUID()}`, precio: 1000, stock: 1 });
  const order = (trackingCode?: string) =>
    container.placeOrder.execute({
      items: [{ plantId: plant.id, quantity: 1 }],
      customer: { nombre: customerName, telefono: "2657 55-1234", direccion: "Calle 1", latitude: -33.5, longitude: -65.5 },
      paymentMethod: "efectivo",
      trackingCode,
    });
  try {
    const results = await Promise.allSettled([order(), order(), order()]);
    const placed = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result): result is PromiseRejectedResult => result.status === "rejected");
    assert.equal(placed.length, 1, "only one buyer gets the last unit");
    assert.deepEqual(rejected.map((result) => (result.reason as { code?: string }).code), ["INSUFFICIENT_STOCK", "INSUFFICIENT_STOCK"]);
    assert.equal((await plants.findById(plant.id))?.stock, 0, "stock never goes negative");

    const { orderId } = (placed[0] as PromiseFulfilledResult<{ orderId: number }>).value;
    const cancels = await Promise.allSettled([
      container.changeOrderStatus.execute(orderId, "cancelado"),
      container.changeOrderStatus.execute(orderId, "cancelado"),
    ]);
    assert.ok(cancels.every((result) => result.status === "fulfilled"), "cancelling twice is not an error");
    assert.equal((await plants.findById(plant.id))?.stock, 1, "the unit comes back once");

    // El mismo envío repetido en paralelo crea una sola orden, aunque no quede stock para la segunda.
    const trackingCode = randomUUID();
    const repeated = await Promise.all([order(trackingCode), order(trackingCode), order(trackingCode)]);
    assert.equal(new Set(repeated.map((result) => result.orderId)).size, 1);
    assert.equal(repeated[0].trackingCode, trackingCode);
    assert.equal((await plants.findById(plant.id))?.stock, 0, "stock is taken once");
  } finally {
    await pool.execute("DELETE d FROM orden_detalle d JOIN ordenes o ON o.id = d.ordenes_id JOIN clientes c ON c.id = o.clientes_id WHERE c.nombre = ?", [customerName]);
    await pool.execute("DELETE o FROM ordenes o JOIN clientes c ON c.id = o.clientes_id WHERE c.nombre = ?", [customerName]);
    await pool.execute("DELETE FROM clientes WHERE nombre = ?", [customerName]);
    await plants.delete(plant.id);
    await pool.end();
  }
});
