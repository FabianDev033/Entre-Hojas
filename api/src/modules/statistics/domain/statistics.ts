import { Money } from "../../../shared/domain/money.js";
import { orderStatuses, saleStatuses, type OrderStatus } from "../../orders/domain/order.js";
import { isLowStock } from "../../catalog/domain/plant.js";

/** Cantidad de órdenes por estado. */
export type StatusCounts = Record<OrderStatus, number>;

/** Órdenes de un día. `sales` suma solo las que cuentan como venta. */
export interface DailyOrders {
  date: string; // AAAA-MM-DD
  sales: Money;
  orders: number;
  byStatus: StatusCounts;
}

/** Compras no anuladas de un día. */
export interface DailyPurchases {
  date: string; // AAAA-MM-DD
  purchases: Money;
}

export interface MonthlyStats {
  month: string; // AAAA-MM
  sales: number;
  orders: number;
  confirmedOrders: number;
  averageOrderValue: number;
  purchases: number;
  profit: number;
}

export interface PeriodStats extends MonthlyStats {
  summaryOrders: StatusCounts;
}

export type DailyStats = Omit<PeriodStats, "month"> & { day: number };

export interface Dashboard {
  salesTotal: number;
  salesPrev: number;
  orderTotal: number;
  orderPrev: number;
  averageOrderValue: number;
  averageOrderValuePrev: number;
  summaryOrders: StatusCounts;
  stock: { id: number; nombre: string; stock: number; actualizado: Date | null }[];
  /** Plantas en stock bajo según su propio umbral, la más urgente primero. */
  lowStock: PlantThreshold[];
  purchasesTotal: number;
  purchasesPrev: number;
  history: MonthlyStats[];
  performance: (MonthlyStats & { revenue: number })[];
  performanceComparison: {
    current: PeriodStats;
    previous: PeriodStats;
    days: { day: number; current: DailyStats; previous: DailyStats }[];
  };
}

/** Stock de una planta y su umbral de aviso (0 = sin aviso). */
export interface PlantThreshold {
  id: number;
  nombre: string;
  stock: number;
  stockMinimo: number;
}

/**
 * Las plantas en stock bajo (misma regla que el catálogo), ordenadas por urgencia:
 * agotadas primero y después las que están más lejos de su mínimo.
 */
export function lowStockFirst(plants: readonly PlantThreshold[]): PlantThreshold[] {
  return plants
    .filter((plant) => isLowStock(plant.stock, plant.stockMinimo))
    .sort(
      (a, b) =>
        a.stock / a.stockMinimo - b.stock / b.stockMinimo || a.stock - b.stock || a.nombre.localeCompare(b.nombre, "es"),
    );
}

export const emptyCounts = (): StatusCounts =>
  Object.fromEntries(orderStatuses.map((status) => [status, 0])) as StatusCounts;

/** Órdenes que cuentan como venta (regla del dominio de órdenes). */
export const confirmedCount = (counts: StatusCounts) =>
  saleStatuses.reduce((total, status) => total + counts[status], 0);

export function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/** Ticket promedio sobre las órdenes confirmadas. */
export const average = (total: number, count: number) => (count === 0 ? 0 : round(total / count, 2));

/** Variación porcentual; si antes era cero y ahora no, cuenta como +100 %. */
export function percentageChange(current: number, previous: number): number {
  if (previous === 0) return current === 0 ? 0 : 100;
  return round(((current - previous) / previous) * 100, 1);
}

/** Suma meses a un "AAAA-MM" (o "AAAA-MM-DD") y devuelve "AAAA-MM". */
export function addMonths(month: string, months: number): string {
  const [year, monthNumber] = month.slice(0, 7).split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + months, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Junta los días de un período en sus totales. */
export function summarize(
  label: string,
  orders: readonly DailyOrders[],
  purchases: readonly DailyPurchases[],
): PeriodStats {
  const counts = emptyCounts();
  let sales = Money.zero();
  let total = 0;
  for (const day of orders) {
    sales = sales.add(day.sales);
    total += day.orders;
    for (const status of orderStatuses) counts[status] += day.byStatus[status];
  }
  const spent = purchases.reduce((sum, day) => sum.add(day.purchases), Money.zero());
  const confirmed = confirmedCount(counts);
  return {
    month: label,
    sales: sales.toNumber(),
    orders: total,
    confirmedOrders: confirmed,
    averageOrderValue: average(sales.toNumber(), confirmed),
    purchases: spent.toNumber(),
    profit: sales.add(spent.times(-1)).toNumber(),
    summaryOrders: counts,
  };
}

const monthOnly = ({ month, sales, orders, confirmedOrders, averageOrderValue, purchases, profit }: MonthlyStats): MonthlyStats =>
  ({ month, sales, orders, confirmedOrders, averageOrderValue, purchases, profit });

const emptyPeriod = (month: string): PeriodStats => summarize(month, [], []);

/**
 * Arma el dashboard con los últimos 12 meses calculados en vivo, así una orden
 * confirmada después de fin de mes cuenta en el mes en que se hizo.
 */
export function buildDashboard(input: {
  month: string; // mes en curso, AAAA-MM
  day: number; // día del mes en curso
  current: PeriodStats;
  /** Totales de los meses anteriores (AAAA-MM); un mes sin actividad puede faltar. */
  pastMonths: ReadonlyMap<string, PeriodStats>;
  /** Días del mes anterior y del actual, para la comparación día a día. */
  dailyOrders: readonly DailyOrders[];
  dailyPurchases: readonly DailyPurchases[];
  stock: Dashboard["stock"];
  thresholds: readonly PlantThreshold[];
}): Dashboard {
  const { month, day, current, pastMonths } = input;
  const months = (from: string, count: number) =>
    Array.from({ length: count }, (_, offset) => {
      const label = addMonths(from, offset);
      return monthOnly(label === month ? current : (pastMonths.get(label) ?? emptyPeriod(label)));
    });
  const history = months(addMonths(month, -3), 4);
  const previousMonth = addMonths(month, -1);
  const previous = history[history.length - 2];
  const dayStats = (label: string, dayNumber: number): DailyStats => {
    const date = `${label}-${String(dayNumber).padStart(2, "0")}`;
    const stats: Partial<PeriodStats> = summarize(
      label,
      input.dailyOrders.filter((row) => row.date === date),
      input.dailyPurchases.filter((row) => row.date === date),
    );
    delete stats.month;
    return { day: dayNumber, ...(stats as Omit<PeriodStats, "month">) };
  };

  return {
    salesTotal: current.sales,
    salesPrev: percentageChange(current.sales, previous.sales),
    orderTotal: current.orders,
    orderPrev: percentageChange(current.orders, previous.orders),
    averageOrderValue: current.averageOrderValue,
    averageOrderValuePrev: percentageChange(current.averageOrderValue, previous.averageOrderValue),
    summaryOrders: current.summaryOrders,
    stock: input.stock,
    lowStock: lowStockFirst(input.thresholds),
    purchasesTotal: current.purchases,
    purchasesPrev: previous.purchases,
    history,
    performance: months(addMonths(month, -11), 12).map((stats) => ({ ...stats, revenue: stats.sales })),
    performanceComparison: {
      current,
      previous: pastMonths.get(previousMonth) ?? emptyPeriod(previousMonth),
      days: Array.from({ length: day }, (_, index) => ({
        day: index + 1,
        current: dayStats(month, index + 1),
        previous: dayStats(previousMonth, index + 1),
      })),
    },
  };
}
