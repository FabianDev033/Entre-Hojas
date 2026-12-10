import assert from "node:assert/strict";
import { test } from "node:test";
import { Money } from "../../src/shared/domain/money.js";
import {
  addMonths,
  buildDashboard,
  emptyCounts,
  percentageChange,
  summarize,
  type DailyOrders,
  type DailyPurchases,
  type PeriodStats,
} from "../../src/modules/statistics/domain/statistics.js";
import {
  CaptureCompletedMonths,
  GetDashboard,
  type MonthlySnapshots,
  type StatisticsReadModel,
} from "../../src/modules/statistics/application/dashboard.js";

const orders = (date: string, counts: Partial<ReturnType<typeof emptyCounts>>, salesCents: number): DailyOrders => {
  const byStatus = { ...emptyCounts(), ...counts };
  return { date, byStatus, orders: Object.values(byStatus).reduce((a, b) => a + b, 0), sales: Money.fromCents(salesCents) };
};
const purchase = (date: string, cents: number): DailyPurchases => ({ date, purchases: Money.fromCents(cents) });

test("meses y porcentajes", () => {
  assert.equal(addMonths("2026-01", -1), "2025-12");
  assert.equal(addMonths("2026-12-01", 1), "2027-01");
  assert.equal(percentageChange(0, 0), 0);
  assert.equal(percentageChange(5, 0), 100);
  assert.equal(percentageChange(150, 100), 50);
});

test("un período suma días: solo confirmadas son venta y la ganancia resta compras", () => {
  const stats = summarize(
    "2026-12",
    [orders("2026-12-01", { confirmado: 2, pendiente: 1 }, 300_010), orders("2026-12-02", { cancelado: 1 }, 0)],
    [purchase("2026-12-01", 100_000)],
  );
  assert.equal(stats.sales, 3000.1);
  assert.equal(stats.orders, 4);
  assert.equal(stats.confirmedOrders, 2);
  assert.equal(stats.averageOrderValue, 1500.05);
  assert.equal(stats.purchases, 1000);
  assert.equal(stats.profit, 2000.1);
  assert.deepEqual(stats.summaryOrders, { pendiente: 1, listo: 0, enviado: 0, confirmado: 2, cancelado: 1 });
});

test("el dashboard compara contra el mes anterior guardado y arma los días", () => {
  const current = summarize("2026-12", [orders("2026-12-02", { confirmado: 1 }, 200_000)], []);
  const previous: PeriodStats = { ...summarize("2026-11", [orders("2026-11-02", { confirmado: 1 }, 100_000)], []) };
  const dashboard = buildDashboard({
    month: "2026-12",
    day: 3,
    current,
    saved: new Map([["2026-11", previous]]),
    dailyOrders: [orders("2026-11-02", { confirmado: 1 }, 100_000), orders("2026-12-02", { confirmado: 1 }, 200_000)],
    dailyPurchases: [],
    stock: [],
  });
  assert.equal(dashboard.salesTotal, 2000);
  assert.equal(dashboard.salesPrev, 100);
  assert.deepEqual(dashboard.history.map((month) => month.month), ["2026-09", "2026-10", "2026-11", "2026-12"]);
  assert.equal(dashboard.performance.length, 12);
  assert.equal(dashboard.performance.at(-1)?.revenue, 2000);
  assert.ok(!("summaryOrders" in dashboard.history[0]));
  assert.equal(dashboard.performanceComparison.days.length, 3);
  assert.equal(dashboard.performanceComparison.days[1].current.sales, 2000);
  assert.equal(dashboard.performanceComparison.days[1].previous.sales, 1000);
  assert.equal(dashboard.performanceComparison.previous.sales, 1000);
});

class InMemoryStatistics implements StatisticsReadModel, MonthlySnapshots {
  saved = new Map<string, PeriodStats>();
  saves = 0;
  constructor(
    private readonly orderRows: DailyOrders[],
    private readonly purchaseRows: DailyPurchases[],
  ) {}
  async today() {
    return { month: "2026-12", day: 10 };
  }
  async dailyOrders(from: string, to: string) {
    return this.orderRows.filter((row) => row.date >= from && row.date < to);
  }
  async dailyPurchases(from: string, to: string) {
    return this.purchaseRows.filter((row) => row.date >= from && row.date < to);
  }
  async firstActivityMonth() {
    return [...this.orderRows, ...this.purchaseRows].map((row) => row.date.slice(0, 7)).sort()[0] ?? null;
  }
  async recentStock() {
    return [];
  }
  async find(from: string, to: string) {
    return [...this.saved.values()].filter((stats) => stats.month >= from && stats.month < to);
  }
  async saveIfMissing(stats: PeriodStats) {
    this.saves++;
    if (!this.saved.has(stats.month)) this.saved.set(stats.month, stats);
  }
}

test("se guarda una foto por mes cerrado, una sola vez, y el mes en curso no", async () => {
  const store = new InMemoryStatistics(
    [orders("2026-09-15", { confirmado: 1 }, 50_000), orders("2026-12-01", { confirmado: 1 }, 10_000)],
    [purchase("2026-10-03", 20_000)],
  );
  const capture = new CaptureCompletedMonths(store, store);
  await capture.execute();
  assert.deepEqual([...store.saved.keys()], ["2026-09", "2026-10", "2026-11"]);
  assert.equal(store.saved.get("2026-10")?.profit, -200);
  await capture.execute();
  assert.equal(store.saves, 3, "los meses ya guardados no se recalculan");

  const dashboard = await new GetDashboard(store, store, capture).execute();
  assert.equal(dashboard.salesTotal, 100);
  assert.deepEqual(dashboard.history.map((month) => month.sales), [500, 0, 0, 100]);
});
