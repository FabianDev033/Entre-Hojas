import { and, desc, eq, gt, gte, isNotNull, lt, sql } from "drizzle-orm";
import type { Database } from "../../../shared/infrastructure/mysql/db.js";
import { Money } from "../../../shared/domain/money.js";
import { compras, ordenes, plantas } from "../../../db/schema.js";
import { storeUtcOffset } from "../../../shared/domain/store-date.js";
import { orderStatuses, saleStatuses } from "../../orders/domain/order.js";
import type { StatisticsReadModel } from "../application/dashboard.js";
import { emptyCounts } from "../domain/statistics.js";

/**
 * Fecha y hora de la orden pasada a la hora del vivero. `fecha` se guarda con
 * NOW() en la zona de la sesión de MySQL (en Railway, UTC): sin convertir, una
 * orden de las 22 hs del 30 caería en el día siguiente.
 */
const orderTimeInStore = sql`CONVERT_TZ(${ordenes.fecha}, @@session.time_zone, ${storeUtcOffset})`;
const orderDay = sql<string>`DATE_FORMAT(${orderTimeInStore}, '%Y-%m-%d')`;
/** Las compras tienen solo fecha (la elige el panel), no hace falta convertirla. */
const purchaseDay = sql<string>`DATE_FORMAT(${compras.fecha}, '%Y-%m-%d')`;

export class MySqlStatistics implements StatisticsReadModel {
  constructor(private readonly db: Database) {}

  async dailyOrders(from: string, to: string) {
    const date = orderDay;
    const rows = await this.db
      .select({
        date,
        estado: ordenes.estado,
        orders: sql<number>`COUNT(*)`,
        total: sql<string>`COALESCE(SUM(${ordenes.total}), 0)`,
      })
      .from(ordenes)
      .where(and(gte(orderTimeInStore, from), lt(orderTimeInStore, to)))
      .groupBy(date, ordenes.estado)
      .orderBy(date);
    // Una fila por día y estado: se agrupan por día y solo las ventas suman al total.
    const byDate = new Map<string, { date: string; sales: Money; orders: number; byStatus: ReturnType<typeof emptyCounts> }>();
    for (const row of rows) {
      const entry = byDate.get(row.date) ?? { date: row.date, sales: Money.zero(), orders: 0, byStatus: emptyCounts() };
      const count = Number(row.orders);
      entry.orders += count;
      if (orderStatuses.includes(row.estado)) entry.byStatus[row.estado] += count;
      if (saleStatuses.includes(row.estado)) entry.sales = entry.sales.add(Money.fromDecimal(row.total));
      byDate.set(row.date, entry);
    }
    return [...byDate.values()];
  }

  async dailyPurchases(from: string, to: string) {
    const date = purchaseDay;
    const rows = await this.db
      .select({ date, total: sql<string>`COALESCE(SUM(${compras.total}), 0)` })
      .from(compras)
      .where(and(eq(compras.anulada, false), gte(compras.fecha, from), lt(compras.fecha, to)))
      .groupBy(date)
      .orderBy(date);
    return rows.map((row) => ({ date: row.date, purchases: Money.fromDecimal(row.total) }));
  }

  recentStock(limit: number) {
    return this.db
      .select({ id: plantas.id, nombre: plantas.nombre, stock: plantas.stock, actualizado: plantas.actualizado })
      .from(plantas)
      .where(isNotNull(plantas.actualizado))
      .orderBy(desc(plantas.actualizado))
      .limit(limit);
  }

  stockThresholds() {
    return this.db
      .select({ id: plantas.id, nombre: plantas.nombre, stock: plantas.stock, stockMinimo: plantas.stockMinimo })
      .from(plantas)
      .where(gt(plantas.stockMinimo, 0));
  }
}
