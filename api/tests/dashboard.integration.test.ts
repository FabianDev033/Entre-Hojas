import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import type { ResultSetHeader } from "mysql2";
import type { Dashboard } from "../src/modules/statistics/domain/statistics.js";

// Mide diferencias: carga datos propios y compara el dashboard antes y después.
test(
  "the dashboard counts only sales, subtracts purchases and computes past months live in Argentina time",
  { skip: process.env.RUN_DB_TESTS !== "1" },
  async () => {
    const { default: pool } = await import("../src/config/database.js");
    const app = await (await import("./helpers/app.js")).loadApp();
    const { createAuthToken } = await import("./helpers/session.js");
    const server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/dashboard`;
    const { token } = await createAuthToken({ id: 1, user: "dashboard-test" });
    const load = async () => {
      const response = await fetch(url, { headers: { cookie: `auth_token=${token}` } });
      assert.equal(response.status, 200, await response.clone().text());
      return (await response.json()) as Dashboard;
    };
    const name = `Dashboard ${randomUUID()}`;
    let customerId: number | undefined;
    const purchaseIds: number[] = [];
    try {
      const before = await load();
      const [customer] = await pool.execute<ResultSetHeader>("INSERT INTO clientes (nombre) VALUES (?)", [name]);
      customerId = customer.insertId;
      for (const [estado, total, fecha] of [
        ["confirmado", 1500.5, null],
        ["pendiente", 900, null],
        ["cancelado", 700, null],
      ] as const) {
        await pool.execute(
          "INSERT INTO ordenes (fecha, estado, total, clientes_id, codigo_seguimiento) VALUES (COALESCE(?, NOW()), ?, ?, ?, ?)",
          [fecha, estado, total, customerId, randomUUID()],
        );
      }
      const [purchase] = await pool.execute<ResultSetHeader>(
        "INSERT INTO compras (fecha, proveedor, total) VALUES (CURRENT_DATE, ?, 200.25)",
        [name],
      );
      purchaseIds.push(purchase.insertId);
      const [voided] = await pool.execute<ResultSetHeader>(
        "INSERT INTO compras (fecha, proveedor, total, anulada) VALUES (CURRENT_DATE, ?, 999, TRUE)",
        [name],
      );
      purchaseIds.push(voided.insertId);

      const after = await load();
      const delta = (pick: (dashboard: Dashboard) => number) => Math.round((pick(after) - pick(before)) * 100) / 100;
      assert.equal(delta((d) => d.salesTotal), 1500.5, "only confirmed orders are sales");
      assert.equal(delta((d) => d.orderTotal), 3);
      assert.equal(delta((d) => d.summaryOrders.confirmado), 1);
      assert.equal(delta((d) => d.summaryOrders.pendiente), 1);
      assert.equal(delta((d) => d.summaryOrders.cancelado), 1);
      assert.equal(delta((d) => d.purchasesTotal), 200.25, "voided purchases do not count");
      assert.equal(delta((d) => d.history.at(-1)!.profit), 1300.25);
      const today = after.performanceComparison.days.at(-1)!;
      const todayBefore = before.performanceComparison.days.at(-1)!;
      assert.equal(Math.round((today.current.sales - todayBefore.current.sales) * 100) / 100, 1500.5);


      // El último día del mes pasado a las 23:30 de Argentina (ya es día 1 en UTC),
      // pendiente: no es venta. Se confirma ahora y tiene que contar en el mes pasado.
      const [late] = await pool.execute<ResultSetHeader>(
        `INSERT INTO ordenes (fecha, estado, total, clientes_id, codigo_seguimiento)
         VALUES (CONVERT_TZ(CONCAT(LAST_DAY(? - INTERVAL 1 MONTH), ' 23:30:00'), '-03:00', @@session.time_zone), 'pendiente', 400, ?, ?)`,
        [`${after.history.at(-1)!.month}-01`, customerId, randomUUID()],
      );
      const pending = await load();
      assert.equal(Math.round((pending.history.at(-2)!.sales - after.history.at(-2)!.sales) * 100) / 100, 0);
      assert.equal(pending.orderTotal, after.orderTotal, "the order belongs to last month, not to the current one");
      await pool.execute("UPDATE ordenes SET estado = 'confirmado' WHERE id = ?", [late.insertId]);
      const confirmed = await load();
      assert.equal(Math.round((confirmed.history.at(-2)!.sales - after.history.at(-2)!.sales) * 100) / 100, 400);
      assert.equal(confirmed.salesTotal, after.salesTotal);
    } finally {
      if (customerId) {
        await pool.execute("DELETE FROM ordenes WHERE clientes_id = ?", [customerId]);
        await pool.execute("DELETE FROM clientes WHERE id = ?", [customerId]);
      }
      for (const id of purchaseIds) await pool.execute("DELETE FROM compras WHERE id = ?", [id]);
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await pool.end();
    }
  },
);
