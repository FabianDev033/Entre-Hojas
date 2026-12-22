import { todayInStore } from "../../../shared/domain/store-date.js";
import {
  addMonths,
  buildDashboard,
  summarize,
  type DailyOrders,
  type DailyPurchases,
  type Dashboard,
  type PeriodStats,
  type PlantThreshold,
} from "../domain/statistics.js";

/**
 * Puerto de lectura sobre órdenes, compras y plantas. Rangos de días [desde, hasta)
 * en hora de Argentina, igual que el día que devuelve `todayInStore`.
 */
export interface StatisticsReadModel {
  dailyOrders(from: string, to: string): Promise<DailyOrders[]>;
  dailyPurchases(from: string, to: string): Promise<DailyPurchases[]>;
  /** Plantas con stock tocado más recientemente. */
  recentStock(limit: number): Promise<Dashboard["stock"]>;
  /** Plantas que tienen umbral de stock bajo (stockMinimo mayor a 0). */
  stockThresholds(): Promise<PlantThreshold[]>;
}

const firstDay = (month: string) => `${month}-01`;

/** Agrupa filas diarias por mes (AAAA-MM). */
const byMonth = <T extends { date: string }>(rows: readonly T[]) => {
  const months = new Map<string, T[]>();
  for (const row of rows) {
    const month = row.date.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), row]);
  }
  return months;
};

/**
 * Dashboard del panel, solo lectura. Los 12 meses se calculan en vivo desde
 * órdenes y compras: para un vivero son pocas filas, y así un cambio posterior
 * (una orden confirmada o una compra anulada después de fin de mes) se refleja.
 */
export class GetDashboard {
  constructor(
    private readonly readModel: StatisticsReadModel,
    private readonly today: () => string = todayInStore,
  ) {}

  async execute(): Promise<Dashboard> {
    const today = this.today();
    const month = today.slice(0, 7);
    const day = Number(today.slice(8, 10));
    const from = firstDay(addMonths(month, -11));
    const to = firstDay(addMonths(month, 1));
    const [dailyOrders, dailyPurchases, stock, thresholds] = await Promise.all([
      this.readModel.dailyOrders(from, to),
      this.readModel.dailyPurchases(from, to),
      this.readModel.recentStock(3),
      this.readModel.stockThresholds(),
    ]);
    const orders = byMonth(dailyOrders);
    const purchases = byMonth(dailyPurchases);
    const pastMonths = new Map<string, PeriodStats>();
    for (let label = addMonths(month, -11); label < month; label = addMonths(label, 1)) {
      pastMonths.set(label, summarize(label, orders.get(label) ?? [], purchases.get(label) ?? []));
    }
    // La comparación día a día solo necesita el mes en curso y el anterior.
    const recent = (rows: readonly { date: string }[]) => rows.filter((row) => row.date >= firstDay(addMonths(month, -1)));
    return buildDashboard({
      month,
      day,
      current: summarize(month, orders.get(month) ?? [], purchases.get(month) ?? []),
      pastMonths,
      dailyOrders: recent(dailyOrders) as DailyOrders[],
      dailyPurchases: recent(dailyPurchases) as DailyPurchases[],
      stock,
      thresholds,
    });
  }
}
