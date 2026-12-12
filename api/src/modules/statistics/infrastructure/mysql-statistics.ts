import { and, desc, eq, gt, gte, isNotNull, lt, sql } from "drizzle-orm";
import type { Database } from "../../../shared/infrastructure/mysql/db.js";
import { Money } from "../../../shared/domain/money.js";
import { compras, monthlyStatistics, ordenes, plantas } from "../../../db/schema.js";
import { orderStatuses, saleStatuses } from "../../orders/domain/order.js";
import type { MonthlySnapshots, StatisticsReadModel } from "../application/dashboard.js";
import { emptyCounts, type PeriodStats } from "../domain/statistics.js";

const day = (column: typeof ordenes.fecha | typeof compras.fecha) => sql<string>`DATE_FORMAT(${column}, '%Y-%m-%d')`;

export class MySqlStatistics implements StatisticsReadModel {
  constructor(private readonly db: Database) {}

  async today() {
    // La fecha de la base (no la del proceso) define en qué mes estamos, igual que las consultas.
    const [rows] = await this.db.execute(sql`SELECT DATE_FORMAT(CURRENT_DATE, '%Y-%m') AS month, DAY(CURRENT_DATE) AS day`);
    const [row] = rows as unknown as { month: string; day: number }[];
    return { month: row.month, day: Number(row.day) };
  }

  async dailyOrders(from: string, to: string) {
    const date = day(ordenes.fecha);
    const rows = await this.db
      .select({
        date,
        estado: ordenes.estado,
        orders: sql<number>`COUNT(*)`,
        total: sql<string>`COALESCE(SUM(${ordenes.total}), 0)`,
      })
      .from(ordenes)
      .where(and(gte(ordenes.fecha, sql`${from}`), lt(ordenes.fecha, sql`${to}`)))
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
    const date = day(compras.fecha);
    const rows = await this.db
      .select({ date, total: sql<string>`COALESCE(SUM(${compras.total}), 0)` })
      .from(compras)
      .where(and(eq(compras.anulada, false), gte(compras.fecha, from), lt(compras.fecha, to)))
      .groupBy(date)
      .orderBy(date);
    return rows.map((row) => ({ date: row.date, purchases: Money.fromDecimal(row.total) }));
  }

  async firstActivityMonth() {
    const [[orders], [purchases]] = await Promise.all([
      this.db.select({ first: sql<string | null>`DATE_FORMAT(MIN(${ordenes.fecha}), '%Y-%m')` }).from(ordenes),
      this.db.select({ first: sql<string | null>`DATE_FORMAT(MIN(${compras.fecha}), '%Y-%m')` }).from(compras),
    ]);
    const months = [orders?.first, purchases?.first].filter((month): month is string => Boolean(month));
    return months.length ? months.sort()[0] : null;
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

export class MySqlMonthlySnapshots implements MonthlySnapshots {
  constructor(private readonly db: Database) {}

  async find(fromMonth: string, toMonth: string): Promise<PeriodStats[]> {
    const rows = await this.db
      .select()
      .from(monthlyStatistics)
      .where(and(gte(monthlyStatistics.month, `${fromMonth}-01`), lt(monthlyStatistics.month, `${toMonth}-01`)))
      .orderBy(monthlyStatistics.month);
    return rows.map((row) => ({
      month: row.month.slice(0, 7),
      sales: Number(row.sales),
      orders: row.orders,
      confirmedOrders: row.confirmedOrders,
      averageOrderValue: Number(row.averageOrderValue),
      purchases: Number(row.purchases),
      profit: Number(row.profit),
      summaryOrders: {
        pendiente: row.pendingOrders,
        listo: row.readyOrders,
        enviado: row.shippedOrders,
        confirmado: row.confirmedOrders,
        cancelado: row.cancelledOrders,
      },
    }));
  }

  async saveIfMissing(stats: PeriodStats) {
    const money = (value: number) => Money.fromDecimal(value).toDecimalString();
    await this.db
      .insert(monthlyStatistics)
      .ignore()
      .values({
        month: `${stats.month}-01`,
        sales: money(stats.sales),
        orders: stats.orders,
        confirmedOrders: stats.confirmedOrders,
        averageOrderValue: money(stats.averageOrderValue),
        purchases: money(stats.purchases),
        profit: money(stats.profit),
        pendingOrders: stats.summaryOrders.pendiente,
        readyOrders: stats.summaryOrders.listo,
        shippedOrders: stats.summaryOrders.enviado,
        cancelledOrders: stats.summaryOrders.cancelado,
      });
  }
}

