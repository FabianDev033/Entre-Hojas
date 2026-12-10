import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import type { Dashboard } from "../src/modules/statistics/domain/statistics.js";

// Mide diferencias: carga datos propios y compara el dashboard antes y después.
test(
  "the dashboard counts only sales, subtracts purchases and snapshots closed months once",
  { skip: process.env.RUN_DB_TESTS !== "1" },
  async () => {
    const { default: pool } = await import("../src/config/database.js");
    const { default: app } = await import("../src/app.js");
    const { createAuthToken } = await import("../src/utils/auth-token.js");
    const server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/dashboard`;
    const { token } = createAuthToken({ id: 1, user: "dashboard-test" });
    const load = async () => {
      const response = await fetch(url, { headers: { cookie: `auth_token=${token}` } });
      assert.equal(response.status, 200, await response.clone().text());
      return (await response.json()) as Dashboard;
    };
    const name = `Dashboard ${randomUUID()}`;
    const [existing] = await pool.query<RowDataPacket[]>("SELECT DATE_FORMAT(month, '%Y-%m-%d') AS month FROM monthly_statistics");
    const savedBefore = new Set(existing.map((row) => row.month));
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
        // Un mes viejo y cerrado: tiene que quedar en su foto mensual.
        ["confirmado", 400, "1999-01-15 10:00:00"],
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

      const [snapshot] = await pool.query<RowDataPacket[]>(
        "SELECT sales, orders, confirmed_orders FROM monthly_statistics WHERE month = '1999-01-01'",
      );
      assert.deepEqual(
        { sales: Number(snapshot[0]?.sales), orders: snapshot[0]?.orders, confirmed: snapshot[0]?.confirmed_orders },
        { sales: 400, orders: 1, confirmed: 1 },
      );
      // Un mes cerrado no se reescribe aunque cambien sus órdenes.
      await pool.execute("UPDATE ordenes SET total = 1 WHERE clientes_id = ? AND fecha < '2000-01-01'", [customerId]);
      await load();
      const [unchanged] = await pool.query<RowDataPacket[]>("SELECT sales FROM monthly_statistics WHERE month = '1999-01-01'");
      assert.equal(Number(unchanged[0].sales), 400);
    } finally {
      if (customerId) {
        await pool.execute("DELETE FROM ordenes WHERE clientes_id = ?", [customerId]);
        await pool.execute("DELETE FROM clientes WHERE id = ?", [customerId]);
      }
      for (const id of purchaseIds) await pool.execute("DELETE FROM compras WHERE id = ?", [id]);
      const [rows] = await pool.query<RowDataPacket[]>("SELECT DATE_FORMAT(month, '%Y-%m-%d') AS month FROM monthly_statistics");
      for (const { month } of rows) if (!savedBefore.has(month)) await pool.execute("DELETE FROM monthly_statistics WHERE month = ?", [month]);
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await pool.end();
    }
  },
);
