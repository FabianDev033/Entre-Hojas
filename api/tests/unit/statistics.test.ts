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
  lowStockFirst,
} from "../../src/modules/statistics/domain/statistics.js";
import { GetDashboard, type StatisticsReadModel } from "../../src/modules/statistics/application/dashboard.js";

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

test("el dashboard compara contra el mes anterior y arma los días", () => {
  const current = summarize("2026-12", [orders("2026-12-02", { confirmado: 1 }, 200_000)], []);
  const previous: PeriodStats = { ...summarize("2026-11", [orders("2026-11-02", { confirmado: 1 }, 100_000)], []) };
  const dashboard = buildDashboard({
    month: "2026-12",
    day: 3,
    current,
    pastMonths: new Map([["2026-11", previous]]),
    dailyOrders: [orders("2026-11-02", { confirmado: 1 }, 100_000), orders("2026-12-02", { confirmado: 1 }, 200_000)],
    dailyPurchases: [],
    stock: [],
    thresholds: [],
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

class InMemoryStatistics implements StatisticsReadModel {
  ranges: [string, string][] = [];
  constructor(
    readonly orderRows: DailyOrders[],
    private readonly purchaseRows: DailyPurchases[],
  ) {}
  async dailyOrders(from: string, to: string) {
    this.ranges.push([from, to]);
    return this.orderRows.filter((row) => row.date >= from && row.date < to);
  }
  async dailyPurchases(from: string, to: string) {
    return this.purchaseRows.filter((row) => row.date >= from && row.date < to);
  }
  async recentStock() {
    return [];
  }
  async stockThresholds() {
    return [
      { id: 1, nombre: "Potus", stock: 5, stockMinimo: 2 },
      { id: 2, nombre: "Calathea", stock: 2, stockMinimo: 4 },
    ];
  }
}

test("los 12 meses se calculan en vivo desde el día de hoy en Argentina", async () => {
  const store = new InMemoryStatistics(
    [orders("2025-12-31", { confirmado: 1 }, 70_000), orders("2026-09-15", { confirmado: 1 }, 50_000), orders("2026-12-01", { confirmado: 1 }, 10_000)],
    [purchase("2026-10-03", 20_000)],
  );
  const dashboard = await new GetDashboard(store, () => "2026-12-10").execute();
  assert.deepEqual(store.ranges, [["2026-01-01", "2027-01-01"]], "un año para atrás, hasta fin del mes en curso");
  assert.equal(dashboard.salesTotal, 100);
  assert.deepEqual(dashboard.history.map((month) => month.sales), [500, 0, 0, 100]);
  assert.equal(dashboard.history[1].profit, -200);
  assert.equal(dashboard.performance.length, 12);
  assert.equal(dashboard.performanceComparison.days.length, 10);
  assert.deepEqual(dashboard.lowStock.map((plant) => plant.nombre), ["Calathea"]);
});

test("una orden confirmada después de fin de mes cuenta en el mes en que se hizo", async () => {
  // Hecha el 30/11 y todavía pendiente: no es venta.
  const store = new InMemoryStatistics([orders("2026-11-30", { pendiente: 1 }, 0)], []);
  const getDashboard = new GetDashboard(store, () => "2026-12-02");
  assert.equal((await getDashboard.execute()).history.at(-2)?.sales, 0);
  // El 2/12 se confirma: noviembre la cuenta, diciembre no.
  store.orderRows[0] = orders("2026-11-30", { confirmado: 1 }, 30_000);
  const dashboard = await getDashboard.execute();
  assert.equal(dashboard.history.at(-2)?.sales, 300);
  assert.equal(dashboard.performanceComparison.previous.sales, 300);
  assert.equal(dashboard.salesTotal, 0);
});

test("stock bajo: misma regla que el catálogo, agotadas primero y después por cercanía al mínimo", () => {
  const plants = [
    { id: 1, nombre: "Sin aviso", stock: 0, stockMinimo: 0 },
    { id: 2, nombre: "Con stock", stock: 4, stockMinimo: 3 },
    { id: 3, nombre: "Justo en el mínimo", stock: 3, stockMinimo: 3 },
    { id: 4, nombre: "Agotada", stock: 0, stockMinimo: 2 },
    { id: 5, nombre: "Casi agotada", stock: 1, stockMinimo: 4 },
  ];
  assert.deepEqual(lowStockFirst(plants).map((plant) => plant.nombre), ["Agotada", "Casi agotada", "Justo en el mínimo"]);
});
