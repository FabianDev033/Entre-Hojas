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

/** Puerto de lectura sobre órdenes, compras y plantas. Rangos de fechas [desde, hasta). */
export interface StatisticsReadModel {
  /** Mes (AAAA-MM) y día de hoy, según la base. */
  today(): Promise<{ month: string; day: number }>;
  dailyOrders(from: string, to: string): Promise<DailyOrders[]>;
  dailyPurchases(from: string, to: string): Promise<DailyPurchases[]>;
  /** Primer mes (AAAA-MM) con órdenes o compras; null si no hay actividad. */
  firstActivityMonth(): Promise<string | null>;
  /** Plantas con stock tocado más recientemente. */
  recentStock(limit: number): Promise<Dashboard["stock"]>;
  /** Plantas que tienen umbral de stock bajo (stockMinimo mayor a 0). */
  stockThresholds(): Promise<PlantThreshold[]>;
}

/** Fotos de meses cerrados. Una vez guardado, un mes no se reescribe. */
export interface MonthlySnapshots {
  /** Meses guardados en [desde, hasta), en formato AAAA-MM. */
  find(fromMonth: string, toMonth: string): Promise<PeriodStats[]>;
  saveIfMissing(stats: PeriodStats): Promise<void>;
}

const firstDay = (month: string) => `${month}-01`;

/** Guarda la foto de cada mes cerrado que todavía no tenga una. */
export class CaptureCompletedMonths {
  constructor(
    private readonly readModel: StatisticsReadModel,
    private readonly snapshots: MonthlySnapshots,
  ) {}

  async execute(): Promise<void> {
    const [{ month: current }, first] = await Promise.all([
      this.readModel.today(),
      this.readModel.firstActivityMonth(),
    ]);
    if (!first || first >= current) return;
    const saved = new Set((await this.snapshots.find(first, current)).map((stats) => stats.month));
    for (let month = first; month < current; month = addMonths(month, 1)) {
      if (saved.has(month)) continue;
      const from = firstDay(month);
      const to = firstDay(addMonths(month, 1));
      const [orders, purchases] = await Promise.all([
        this.readModel.dailyOrders(from, to),
        this.readModel.dailyPurchases(from, to),
      ]);
      await this.snapshots.saveIfMissing(summarize(month, orders, purchases));
    }
  }
}

/** Dashboard del panel: solo lectura, salvo completar las fotos que falten. */
export class GetDashboard {
  constructor(
    private readonly readModel: StatisticsReadModel,
    private readonly snapshots: MonthlySnapshots,
    private readonly capture: CaptureCompletedMonths,
  ) {}

  async execute(): Promise<Dashboard> {
    // Si el servidor estuvo apagado a fin de mes, se pone al día antes de mostrar el historial.
    await this.capture.execute();
    const { month, day } = await this.readModel.today();
    const from = firstDay(addMonths(month, -1));
    const to = firstDay(addMonths(month, 1));
    const [dailyOrders, dailyPurchases, saved, stock, thresholds] = await Promise.all([
      this.readModel.dailyOrders(from, to),
      this.readModel.dailyPurchases(from, to),
      this.snapshots.find(addMonths(month, -11), month),
      this.readModel.recentStock(3),
      this.readModel.stockThresholds(),
    ]);
    const inMonth = <T extends { date: string }>(rows: readonly T[]) =>
      rows.filter((row) => row.date.startsWith(`${month}-`));
    return buildDashboard({
      month,
      day,
      current: summarize(month, inMonth(dailyOrders), inMonth(dailyPurchases)),
      saved: new Map(saved.map((stats) => [stats.month, stats])),
      dailyOrders,
      dailyPurchases,
      stock,
      thresholds,
    });
  }
}
