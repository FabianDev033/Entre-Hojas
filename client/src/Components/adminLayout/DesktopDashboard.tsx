import { useState, type ReactNode } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useDashboardStats, type MetricPeriod } from "../../contexts/DashboardStatsContext";
import { capitalize, money, previousOf, todayLabel } from "../../utils/dashboardFormat";
import { Skeleton } from "../common/Skeleton";
import Notice from "../common/Notice";
import DashboardCharts from "./DashboardCharts";
import OrdersDonut from "./OrdersDonut";
import { LowStockCount, LowStockList, PerformanceEmpty, VariationChip } from "./DashboardBits";

const card = "flex flex-col rounded-xl bg-bg-light p-4 text-black shadow-[0px_4px_4px_0px_rgba(0,0,0,0.12)]";
const cardTitle = "font-Outfit text-lg font-light";

/** Barritas de los últimos meses: solo si hay 2 meses o más con datos (una sola barra no dice nada). */
function MonthBars({ history, metric }: { history: MetricPeriod[] | undefined; metric: "sales" | "orders" | "aov" }) {
  if ((history ?? []).filter((month) => month.value > 0).length < 2) return null;
  return (
    <div className="h-16 w-28 shrink-0">
      <DashboardCharts metric={metric} />
    </div>
  );
}

function Kpi({ title, value, chip, chart }: { title: string; value: string; chip: ReactNode; chart: ReactNode }) {
  return (
    <article className={`${card} gap-2`}>
      <h2 className={cardTitle}>{title}</h2>
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="font-Manrope text-4xl font-medium">{value}</span>
          {chip}
        </div>
        {chart}
      </div>
    </article>
  );
}

function KpiSkeleton() {
  return (
    <div className={`${card} gap-3`}>
      <Skeleton className="h-6 w-32 rounded-full" />
      <Skeleton className="h-9 w-40 rounded-full" />
      <Skeleton className="h-5 w-36 rounded-full" />
    </div>
  );
}

/** Dashboard del panel en compu: tres números arriba, Desempeño a la izquierda y la columna de resumen a la derecha. */
export default function DesktopDashboard() {
  const { currentUser } = useAuth();
  const {
    salesStats,
    orderStats,
    aovStats,
    summaryOrdersStats,
    stockStats,
    revenueStats,
    performanceComparisonStats,
    isLoading,
    error,
  } = useDashboardStats();
  const [view, setView] = useState<"comparison" | "complete">("comparison");
  // Solo la primera carga: cuando llega una orden nueva se actualiza sin volver a los esqueletos.
  const showSkeleton = isLoading && !salesStats;

  const hasSales = (performanceComparisonStats?.days ?? []).some(
    ({ current, previous }) => current.sales > 0 || previous.sales > 0,
  );
  const emptyComparison = view === "comparison" && !hasSales;
  const lowStock = stockStats?.low ?? [];

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-8 font-Outfit text-black">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-medium">Hola {capitalize(currentUser?.user)}</h1>
        <p className="font-Manrope text-base text-black/70">{todayLabel()}</p>
      </header>

      {error && <Notice>{error}</Notice>}

      {showSkeleton ? (
        <div className="flex flex-1 flex-col gap-6">
          <span role="status" className="sr-only">
            Cargando estadísticas...
          </span>
          <div aria-hidden="true" className="grid grid-cols-3 gap-6">
            <KpiSkeleton />
            <KpiSkeleton />
            <KpiSkeleton />
          </div>
          <div aria-hidden="true" className="grid flex-1 grid-cols-3 gap-6">
            <div className={`${card} col-span-2 gap-4`}>
              <Skeleton className="h-6 w-32 rounded-full" />
              <Skeleton className="w-full flex-1 rounded-md" />
            </div>
            <div className="flex flex-col gap-6">
              <Skeleton className="h-40 rounded-xl" />
              <Skeleton className="h-40 rounded-xl" />
              <Skeleton className="h-32 rounded-xl" />
            </div>
          </div>
        </div>
      ) : (
        <>
          <section className="grid grid-cols-3 gap-6">
            <Kpi
              title="Ventas"
              value={money.format(salesStats?.total ?? 0)}
              chip={
                <VariationChip
                  variation={salesStats?.variation ?? 0}
                  current={salesStats?.total ?? 0}
                  previous={previousOf(salesStats?.history)}
                />
              }
              chart={<MonthBars history={salesStats?.history} metric="sales" />}
            />
            <Kpi
              title="Órdenes"
              value={String(orderStats?.total ?? 0)}
              chip={
                <VariationChip
                  variation={orderStats?.variation ?? 0}
                  current={orderStats?.total ?? 0}
                  previous={previousOf(orderStats?.history)}
                />
              }
              chart={<MonthBars history={orderStats?.history} metric="orders" />}
            />
            <Kpi
              title="Valor promedio por orden"
              value={money.format(aovStats?.total ?? 0)}
              chip={
                <VariationChip
                  variation={aovStats?.variation ?? 0}
                  current={aovStats?.total ?? 0}
                  previous={previousOf(aovStats?.history)}
                />
              }
              chart={<MonthBars history={aovStats?.history} metric="aov" />}
            />
          </section>

          <section className="grid flex-1 grid-cols-3 gap-6">
            {/* Sin ventas queda como una franja chica arriba, en vez de estirarse vacía. */}
            <article className={`${card} col-span-2 gap-4 ${emptyComparison ? "self-start" : ""}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <h2 className={cardTitle}>Desempeño</h2>
                  <span className="font-Manrope text-sm text-black/60">
                    {view === "comparison"
                      ? "Ventas por día, este mes contra el anterior"
                      : "Ventas de los últimos 12 meses"}
                  </span>
                </div>
                <div
                  role="group"
                  aria-label="Vista del gráfico"
                  className="flex rounded-full bg-bg-dark p-1 font-Manrope text-sm">
                  {(
                    [
                      ["comparison", "Este mes"],
                      ["complete", "Historial"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={view === id}
                      onClick={() => setView(id)}
                      className={`cursor-pointer rounded-full px-3 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-plum ${view === id ? "bg-bg-light text-alt-dark shadow-sm" : "text-black/70 hover:text-black"}`}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              {emptyComparison ? (
                <PerformanceEmpty />
              ) : (
                <>
                  <div className="min-h-72 flex-1">
                    <DashboardCharts metric={view === "comparison" ? "comparison" : "performance"} />
                  </div>
                  {view === "comparison" && (
                    <div className="flex gap-4 font-Manrope text-sm">
                      <span className="flex items-center gap-2">
                        <span aria-hidden="true" className="size-3 rounded-full bg-alt" /> Este mes
                      </span>
                      <span className="flex items-center gap-2">
                        <span aria-hidden="true" className="size-3 rounded-full bg-alt/30" /> Mes pasado
                      </span>
                    </div>
                  )}
                </>
              )}
            </article>

            <div className="flex flex-col gap-6">
              <article className={`${card} gap-4`}>
                <h2 className={cardTitle}>Resumen de órdenes</h2>
                <OrdersDonut summary={summaryOrdersStats} />
              </article>

              <article className={`${card} gap-2`}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className={cardTitle}>Stock bajo</h2>
                  <LowStockCount count={lowStock.length} />
                </div>
                <LowStockList plants={lowStock} limit={4} />
              </article>

              <article className={`${card} gap-2`}>
                <h2 className={cardTitle}>Ganancias</h2>
                <span className="font-Manrope text-4xl font-medium">{money.format(revenueStats?.profit ?? 0)}</span>
                <span className="font-Manrope text-sm text-black/60">
                  Ventas {money.format(revenueStats?.sales ?? 0)} − Compras {money.format(revenueStats?.purchases ?? 0)}
                </span>
                <VariationChip
                  variation={revenueStats?.variation ?? 0}
                  current={revenueStats?.profit ?? 0}
                  previous={revenueStats?.history.at(-2)?.profit ?? 0}
                />
              </article>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
