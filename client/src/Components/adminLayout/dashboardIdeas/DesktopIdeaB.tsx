import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../contexts/AuthContext";
import { useDashboardStats } from "../../../contexts/DashboardStatsContext";
import DashboardCharts from "../DashboardCharts";
import OrdersDonut from "../OrdersDonut";
import {
  LowStockEmpty,
  LowStockRow,
  PerformanceEmpty,
  SeeProductsLink,
  Sparkline,
  VariationChip,
  greeting,
  money,
  todayLabel,
  useLowStock,
} from "./shared";

const card = "flex flex-col rounded-xl bg-bg-light p-4 text-black shadow-[0px_4px_4px_0px_rgba(0,0,0,0.12)]";
type Period = "current" | "previous";

const relative = new Intl.RelativeTimeFormat("es-AR", { numeric: "auto" });
const ago = (date: string) => {
  const days = Math.round((new Date(date).getTime() - Date.now()) / 86_400_000);
  return relative.format(days, "day");
};

/** Idea B: cuatro números arriba (Ganancias primero), gráfico + dona y stock abajo. */
export default function DesktopIdeaB() {
  const { currentUser } = useAuth();
  const { salesStats, orderStats, aovStats, revenueStats, stockStats, performanceComparisonStats } = useDashboardStats();
  const lowStock = useLowStock();
  const [period, setPeriod] = useState<Period>("current");
  const [view, setView] = useState<"comparison" | "complete">("comparison");

  const isCurrent = period === "current";
  const month = performanceComparisonStats?.[period];
  const history = revenueStats?.history ?? [];
  // En "Mes pasado" la tendencia termina en ese mes.
  const upTo = <T,>(items: T[]) => (isCurrent ? items : items.slice(0, -1));
  const prev = (values: number[]) => values.at(isCurrent ? -2 : -3) ?? 0;

  const sales = month?.sales ?? 0;
  const purchases = month?.purchases ?? 0;
  const kpis = [
    {
      title: "Ventas",
      value: money.format(sales),
      values: upTo((salesStats?.history ?? []).map((item) => item.value)),
      variation: salesStats?.variation ?? 0,
      current: sales,
    },
    {
      title: "Órdenes",
      value: String(month?.orders ?? 0),
      values: upTo((orderStats?.history ?? []).map((item) => item.value)),
      variation: orderStats?.variation ?? 0,
      current: month?.orders ?? 0,
    },
    {
      title: "Promedio por orden",
      value: money.format(month?.averageOrderValue ?? 0),
      values: upTo((aovStats?.history ?? []).map((item) => item.value)),
      variation: aovStats?.variation ?? 0,
      current: month?.averageOrderValue ?? 0,
    },
  ];
  const profits = upTo(history.map((item) => item.profit));
  const hasSales = (performanceComparisonStats?.days ?? []).some(
    ({ current, previous }) => current.sales > 0 || previous.sales > 0,
  );

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto px-8 pt-8 pb-8 font-Outfit text-black">
      <header className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-medium">Hola {greeting(currentUser?.user)}</h1>
          <p className="font-Manrope text-base text-black/70">{todayLabel()}</p>
        </div>
        <div role="group" aria-label="Período" className="flex gap-1 rounded-full bg-bg-darker/70 p-1 font-Manrope text-sm">
          {(
            [
              ["current", "Este mes"],
              ["previous", "Mes pasado"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={period === value}
              onClick={() => setPeriod(value)}
              className={`h-9 cursor-pointer rounded-full px-4 transition ${period === value ? "bg-bg-light text-plum shadow-sm" : "text-black/70 hover:text-black"}`}>
              {label}
            </button>
          ))}
        </div>
      </header>

      <section className="grid grid-cols-4 gap-6">
        <article className="flex flex-col gap-2 rounded-xl bg-linear-to-br from-plum to-plum-dark p-4 text-bg-light shadow-md">
          <h2 className="text-lg font-light">Ganancias</h2>
          <span className="font-Manrope text-4xl font-medium">{money.format(sales - purchases)}</span>
          <span className="font-Manrope text-sm text-bg-light/80">
            {money.format(sales)} ventas − {money.format(purchases)} compras
          </span>
          {isCurrent && (
            <VariationChip onDark variation={revenueStats?.variation ?? 0} current={sales - purchases} previous={prev(profits)} />
          )}
        </article>
        {kpis.map((kpi) => (
          <article key={kpi.title} className={`${card} gap-2`}>
            <h2 className="text-lg font-light">{kpi.title}</h2>
            <span className="font-Manrope text-4xl font-medium">{kpi.value}</span>
            <div className="flex items-center justify-between gap-4">
              {isCurrent ? (
                <VariationChip variation={kpi.variation} current={kpi.current} previous={prev(kpi.values)} />
              ) : (
                <span className="font-Manrope text-sm text-black/60">Mes cerrado</span>
              )}
              <Sparkline values={kpi.values} className="h-8 w-20 shrink-0" />
            </div>
          </article>
        ))}
      </section>

      <section className="grid grid-cols-3 gap-6">
        <article className={`${card} col-span-2 gap-4`}>
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-lg font-light">Desempeño</h2>
              <span className="font-Manrope text-sm text-black/60">
                {view === "comparison" ? "Ventas por día, este mes contra el anterior" : "Ventas de los últimos 12 meses"}
              </span>
            </div>
            <div role="group" aria-label="Vista del gráfico" className="flex rounded-full bg-bg-dark p-1 font-Manrope text-sm">
              {(
                [
                  ["comparison", "Por día"],
                  ["complete", "Por mes"],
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
            <div className="h-64">
              <DashboardCharts metric={view === "comparison" ? "comparison" : "performance"} />
            </div>
          )}
        </article>

        <article className={`${card} gap-4`}>
          <h2 className="text-lg font-light">Resumen de órdenes</h2>
          <div className="my-auto">
            <OrdersDonut summary={month?.summaryOrders} />
          </div>
          <Link to="/admin/ordenes" className="font-Manrope text-sm font-medium text-alt-dark underline-offset-4 hover:underline">
            Ver órdenes →
          </Link>
        </article>
      </section>

      <section className="grid grid-cols-3 gap-6">
        <article className={`${card} col-span-2 gap-2`}>
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-light">Stock bajo</h2>
              {lowStock && lowStock.length > 0 && (
                <span className="rounded-full bg-warn/20 px-2 py-1 font-Manrope text-xs font-semibold text-warn">
                  {lowStock.length} plantas
                </span>
              )}
            </div>
            <SeeProductsLink count={lowStock?.length ?? 0} />
          </div>
          <ul className="grid grid-cols-2 gap-x-8">
            {(lowStock ?? []).slice(0, 6).map((plant) => (
              <LowStockRow key={plant.id} plant={plant} bar />
            ))}
          </ul>
          {lowStock?.length === 0 && <LowStockEmpty />}
        </article>

        <article className={`${card} gap-2`}>
          <h2 className="text-lg font-light">Últimos ingresos de stock</h2>
          <ul className="flex flex-col divide-y divide-black/10 font-Manrope text-sm">
            {(stockStats?.updates ?? []).slice(0, 4).map((plant) => (
              <li key={plant.id} className="flex items-center gap-2 py-2">
                <span className="truncate">{plant.nombre}</span>
                <span className="ml-auto shrink-0 tabular-nums font-medium">{plant.stock} u.</span>
                <span className="w-16 shrink-0 text-right text-xs text-black/50">{ago(plant.actualizado)}</span>
              </li>
            ))}
            {stockStats?.updates.length === 0 && <li className="py-2 text-black/60">Sin movimientos</li>}
          </ul>
        </article>
      </section>
    </div>
  );
}
