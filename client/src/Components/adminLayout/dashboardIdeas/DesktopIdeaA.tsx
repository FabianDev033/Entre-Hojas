import { useState, type ReactNode } from "react";
import { useAuth } from "../../../contexts/AuthContext";
import { useDashboardStats } from "../../../contexts/DashboardStatsContext";
import DashboardCharts from "../DashboardCharts";
import OrdersDonut from "../OrdersDonut";
import {
  LowStockEmpty,
  LowStockRow,
  PerformanceEmpty,
  SeeProductsLink,
  VariationChip,
  greeting,
  money,
  previousOf,
  todayLabel,
  useLowStock,
} from "./shared";

const card = "flex flex-col rounded-xl bg-bg-light p-4 text-black shadow-[0px_4px_4px_0px_rgba(0,0,0,0.12)]";

function Kpi({
  title,
  value,
  chip,
  chart,
}: {
  title: string;
  value: string;
  chip: ReactNode;
  chart: ReactNode;
}) {
  return (
    <article className={`${card} gap-2`}>
      <h2 className="font-Outfit text-lg font-light">{title}</h2>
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

/** Idea A: mismo esquema, con ajustes chicos. */
export default function DesktopIdeaA() {
  const { currentUser } = useAuth();
  const { salesStats, orderStats, aovStats, summaryOrdersStats, revenueStats, performanceComparisonStats } =
    useDashboardStats();
  const lowStock = useLowStock();
  const [view, setView] = useState<"comparison" | "complete">("comparison");

  const hasSales = (performanceComparisonStats?.days ?? []).some(
    ({ current, previous }) => current.sales > 0 || previous.sales > 0,
  );
  // Solo se muestran las barritas si hay más de un mes con datos: una sola barra no dice nada.
  const bars = (history: { value: number }[] | undefined, metric: "sales" | "orders" | "aov") =>
    (history ?? []).filter((item) => item.value > 0).length > 1 ? (
      <div className="h-16 w-28 shrink-0">
        <DashboardCharts metric={metric} />
      </div>
    ) : null;

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto px-8 pt-8 pb-8 font-Outfit">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-medium text-black">Hola {greeting(currentUser?.user)}</h1>
        <p className="font-Manrope text-base text-black/70">{todayLabel()}</p>
      </header>

      <section className="grid grid-cols-3 gap-6">
        <Kpi
          title="Ventas"
          value={money.format(salesStats?.total ?? 0)}
          chip={<VariationChip variation={salesStats?.variation ?? 0} current={salesStats?.total ?? 0} previous={previousOf(salesStats?.history)} />}
          chart={bars(salesStats?.history, "sales")}
        />
        <Kpi
          title="Órdenes"
          value={String(orderStats?.total ?? 0)}
          chip={<VariationChip variation={orderStats?.variation ?? 0} current={orderStats?.total ?? 0} previous={previousOf(orderStats?.history)} />}
          chart={bars(orderStats?.history, "orders")}
        />
        <Kpi
          title="Valor promedio por orden"
          value={money.format(aovStats?.total ?? 0)}
          chip={<VariationChip variation={aovStats?.variation ?? 0} current={aovStats?.total ?? 0} previous={previousOf(aovStats?.history)} />}
          chart={bars(aovStats?.history, "aov")}
        />
      </section>

      <section className="grid flex-1 grid-cols-3 gap-6">
        <article className={`${card} col-span-2 gap-4 ${view === "comparison" && !hasSales ? "self-start" : ""}`}>
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="font-Outfit text-lg font-light">Desempeño</h2>
              <span className="font-Manrope text-sm text-black/60">
                {view === "comparison" ? "Ventas por día, este mes contra el anterior" : "Ventas de los últimos 12 meses"}
              </span>
            </div>
            <div role="group" aria-label="Vista del gráfico" className="flex rounded-full bg-bg-dark p-1 font-Manrope text-sm">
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
                  className={`cursor-pointer rounded-full px-3 py-1 transition-colors ${view === id ? "bg-bg-light text-alt-dark shadow-sm" : "text-black/70 hover:text-black"}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          {view === "comparison" && !hasSales ? (
            <PerformanceEmpty />
          ) : (
            <>
              <div className="min-h-72 flex-1">
                <DashboardCharts metric={view === "comparison" ? "comparison" : "performance"} />
              </div>
              {view === "comparison" && (
                <div className="flex gap-4 font-Manrope text-sm">
                  <span className="flex items-center gap-2">
                    <span className="size-3 rounded-full bg-alt" /> Este mes
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="size-3 rounded-full bg-alt/30" /> Mes pasado
                  </span>
                </div>
              )}
            </>
          )}
        </article>

        <div className="flex flex-col gap-6">
          <article className={`${card} gap-4`}>
            <h2 className="font-Outfit text-lg font-light">Resumen de órdenes</h2>
            <OrdersDonut summary={summaryOrdersStats} />
          </article>

          <article className={`${card} gap-2`}>
            <div className="flex items-center justify-between">
              <h2 className="font-Outfit text-lg font-light">Stock bajo</h2>
              {lowStock && lowStock.length > 0 && (
                <span className="rounded-full bg-warn/20 px-2 py-1 font-Manrope text-xs font-semibold text-warn">
                  {lowStock.length}
                </span>
              )}
            </div>
            <ul className="flex flex-col divide-y divide-black/10">
              {(lowStock ?? []).slice(0, 4).map((plant) => (
                <LowStockRow key={plant.id} plant={plant} />
              ))}
            </ul>
            {lowStock?.length === 0 && <LowStockEmpty />}
            <SeeProductsLink count={lowStock?.length ?? 0} />
          </article>

          <article className={`${card} gap-2`}>
            <h2 className="font-Outfit text-lg font-light">Ganancias</h2>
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
    </div>
  );
}
