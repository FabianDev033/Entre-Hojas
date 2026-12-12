import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";

// Opt in with RUN_DB_TESTS=1. Only creates and deletes its own plant, customer and order.
test("an order that leaves a plant at its threshold shows it as low stock", {
  skip: process.env.RUN_DB_TESTS !== "1",
}, async () => {
  const { default: pool } = await import("../src/config/database.js");
  const { db } = await import("../src/shared/infrastructure/mysql/db.js");
  const { plants } = await (await import("./helpers/catalog.js")).loadCatalog();
  const { container } = await import("../src/main/container.js");
  const { MySqlSoldPlantsStock } = await import("../src/modules/notifications/infrastructure/mysql-sold-plants-stock.js");
  const customerName = `Stock bajo ${randomUUID()}`;
  const plant = await plants.create({ nombre: `Prueba ${randomUUID()}`, precio: 1000, stock: 5, stockMinimo: 3 });

  try {
    assert.equal((await plants.findEditById(plant.id))?.stockMinimo, 3);
    assert.ok(!Object.hasOwn(plant, "stockMinimo"), "the store does not see the threshold");
    const before = (await plants.findAllInventory()).find((row) => row.id === plant.id);
    assert.equal(before?.stockBajo, false);

    const { orderId } = await container.placeOrder.execute({
      // La misma planta en dos líneas: se suma.
      items: [{ plantId: plant.id, quantity: 1 }, { plantId: plant.id, quantity: 1 }],
      customer: { nombre: customerName, direccion: "Calle 123", latitude: -34.6, longitude: -58.4 },
      paymentMethod: "efectivo",
    });

    assert.deepEqual(await new MySqlSoldPlantsStock(db).forOrder(orderId), [
      { plantId: plant.id, nombre: plant.nombre, sold: 2, stock: 3, stockMinimo: 3 },
    ]);
    const after = (await plants.findAllInventory()).find((row) => row.id === plant.id);
    assert.equal(after?.stock, 3);
    assert.equal(after?.stockMinimo, 3);
    assert.equal(after?.stockBajo, true);
    // El dashboard la muestra en "Stock bajo" con su mínimo.
    const dashboard = await container.getDashboard.execute();
    assert.deepEqual(
      dashboard.lowStock.find((row) => row.id === plant.id),
      { id: plant.id, nombre: plant.nombre, stock: 3, stockMinimo: 3 },
    );
  } finally {
    await pool.execute("DELETE e FROM orden_eventos e JOIN ordenes o ON o.id = e.orden_id JOIN clientes c ON c.id = o.clientes_id WHERE c.nombre = ?", [customerName]);
    await pool.execute("DELETE d FROM orden_detalle d JOIN ordenes o ON o.id = d.ordenes_id JOIN clientes c ON c.id = o.clientes_id WHERE c.nombre = ?", [customerName]);
    await pool.execute("DELETE o FROM ordenes o JOIN clientes c ON c.id = o.clientes_id WHERE c.nombre = ?", [customerName]);
    await pool.execute("DELETE FROM clientes WHERE nombre = ?", [customerName]);
    await plants.delete(plant.id);
    await pool.end();
  }
});
