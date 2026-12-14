import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LogOut, Plant } from "../../assets/icons";
import { Logo } from "../../assets/images";
import { useAuth } from "../../contexts/AuthContext";
import { useDashboardStats } from "../../contexts/DashboardStatsContext";
import { isStandalone } from "../../utils/displayMode";
import DashboardCharts from "./DashboardCharts";
import OrdersDonut from "./OrdersDonut";
import ThemeToggle from "./ThemeToggle";
import { DevCredit, Skeleton } from "../common";
import Notice from "../common/Notice";
import { LowStockCount, LowStockList, PerformanceEmpty, VariationChip } from "./DashboardBits";
import { capitalize, money, previousOf, todayLabel } from "../../utils/dashboardFormat";

type Period = "current" | "previous";

/** Variación contra el mes pasado; en "Mes pasado" no se muestra. */
type Change = { variation: number; current: number; previous: number } | null;

function MetricCard({
  title,
  value,
  change,
  wide = false,
}: {
  title: string;
  value: string;
  change: Change;
  /** A todo el ancho entra el "vs mes pasado" al lado del chip. */
  wide?: boolean;
}) {
  return (
    <article className="flex flex-col gap-4 rounded-xl bg-bg-light p-4 shadow-sm">
      <h3 className="font-Outfit text-base text-black">{title}</h3>
      <p className="font-Manrope text-3xl text-black">{value}</p>
      {change && <VariationChip {...change} short={!wide} />}
    </article>
  );
}

/** Dashboard del panel en celular y tablet, según el diseño mobile. */
const footerButton =
  "flex h-12 items-center justify-center gap-2 rounded-full border border-plum/30 px-4 font-Manrope text-base text-plum transition hover:bg-mauve/40 focus-visible:outline-2 focus-visible:outline-plum";

export default function MobileDashboard() {
  const navigate = useNavigate();
  // En la app instalada (PWA) el panel no sale a la tienda.
  const installed = isStandalone();
  const { currentUser, logout } = useAuth();
  const {
    salesStats,
    orderStats,
    aovStats,
    revenueStats,
    stockStats,
    performanceComparisonStats,
    isLoading,
    error,
  } = useDashboardStats();
  const [period, setPeriod] = useState<Period>("current");

  const month = performanceComparisonStats?.[period];
  const isCurrent = period === "current";
  const sales = month?.sales ?? 0;
  const purchases = month?.purchases ?? 0;
  const profit = sales - purchases;

  const today = todayLabel();
  const userName = capitalize(currentUser?.user);
  const hasSales = (performanceComparisonStats?.days ?? []).some(
    ({ current, previous }) => current.sales > 0 || previous.sales > 0,
  );
  const lowStock = stockStats?.low ?? [];

  const handleLogout = () => {
    logout()
      .then(() => navigate("/admin/login"))
      .catch((logoutError) => console.error("Error al cerrar sesión:", logoutError));
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pt-4 font-Outfit text-black sm:px-6">
      <header className="flex items-start justify-between gap-4">
        <Link to={installed ? "/admin" : "/"} aria-label={installed ? "Inicio del panel" : "Ir a la tienda"} className="shrink-0">
          <img src={Logo} alt="" className="size-12 min-[400px]:size-16" />
        </Link>
        <div className="text-right">
          <h1 className="text-3xl font-semibold">Hola {userName}</h1>
          <p className="font-Manrope text-base text-black/70">{today}</p>
        </div>
      </header>

      {error && (
        <Notice>{error}</Notice>
      )}

      <section
        aria-label="Ganancias"
        className={`flex flex-col gap-4 rounded-3xl bg-linear-to-br from-plum to-plum-dark p-6 text-bg-light shadow-md`}>
        <h2 className="text-lg">Ganancias</h2>
        {isLoading ? (
          <Skeleton className="h-12 w-48 rounded-full bg-bg-light/20" />
        ) : (
          <p className="animate-fade-in font-Manrope text-5xl font-medium">{money.format(profit)}</p>
        )}
        {isCurrent && revenueStats && (
          <VariationChip
            onDark
            variation={revenueStats.variation}
            current={revenueStats.profit}
            previous={revenueStats.history.at(-2)?.profit ?? 0}
          />
        )}
        <div className="mt-4 grid grid-cols-2 border-t border-bg-light/40 pt-4">
          <div className="flex flex-col gap-2 pr-4">
            <span className="text-base">Ventas</span>
            {isLoading ? (
              <Skeleton className="h-8 w-24 rounded-full bg-bg-light/20" />
            ) : (
              <span className="animate-fade-in font-Manrope text-2xl">{money.format(sales)}</span>
            )}
          </div>
          <div className="flex flex-col gap-2 border-l border-bg-light/40 pl-4">
            <span className="text-base">Compras</span>
            {isLoading ? (
              <Skeleton className="h-8 w-24 rounded-full bg-bg-light/20" />
            ) : (
              <span className="animate-fade-in font-Manrope text-2xl">{money.format(purchases)}</span>
            )}
          </div>
        </div>
      </section>

      <div
        role="group"
        aria-label="Período"
        className="grid grid-cols-2 gap-1 rounded-full bg-bg-darker/70 p-1">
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
            className={`h-12 cursor-pointer rounded-full text-lg transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum ${period === value ? "bg-bg-light text-plum shadow-sm" : "text-black"}`}>
            {label}
          </button>
        ))}
      </div>

      <section className="flex flex-col gap-2 rounded-xl bg-bg-light p-4 shadow-sm">
        <h2 className="text-lg">Desempeño</h2>
        {hasSales || isLoading ? (
          <>
            <p className="font-Manrope text-3xl">{money.format(sales)}</p>
            <div className="h-48">
              <DashboardCharts metric="comparison" compact />
            </div>
            <div className="flex gap-4 font-Manrope text-sm">
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-alt" />
                Este mes
              </span>
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-alt/30" />
                Mes pasado
              </span>
            </div>
          </>
        ) : (
          <PerformanceEmpty />
        )}
      </section>

      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-2xl">Métricas</h2>
        {isCurrent && <span className="font-Manrope text-sm text-black/60">vs mes pasado</span>}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <MetricCard
          title="Ventas"
          value={money.format(sales)}
          change={
            isCurrent
              ? { variation: salesStats?.variation ?? 0, current: sales, previous: previousOf(salesStats?.history) }
              : null
          }
        />
        <MetricCard
          title="Órdenes"
          value={String(month?.orders ?? 0)}
          change={
            isCurrent
              ? {
                  variation: orderStats?.variation ?? 0,
                  current: month?.orders ?? 0,
                  previous: previousOf(orderStats?.history),
                }
              : null
          }
        />
      </div>

      <section className="flex flex-col gap-4 rounded-xl bg-bg-light p-4 shadow-sm">
        <h3 className="font-Outfit text-base">Resumen de órdenes</h3>
        <OrdersDonut summary={month?.summaryOrders} size="lg" />
      </section>

      <MetricCard
        wide
        title="Promedio por orden"
        value={money.format(month?.averageOrderValue ?? 0)}
        change={
          isCurrent
            ? {
                variation: aovStats?.variation ?? 0,
                current: month?.averageOrderValue ?? 0,
                previous: previousOf(aovStats?.history),
              }
            : null
        }
      />

      {/* El stock es de hoy: no cambia con Este mes / Mes pasado. */}
      <section className="flex flex-col gap-2 rounded-xl bg-bg-light p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-Outfit text-base">Stock bajo</h3>
          <LowStockCount count={lowStock.length} />
        </div>
        <LowStockList plants={lowStock} limit={3} />
      </section>

      {/* Mismo estilo para los dos: son las dos salidas del panel. */}
      <div className={`grid gap-4 ${installed ? "grid-cols-1" : "grid-cols-2"}`}>
        <ThemeToggle label className={`justify-center ${installed ? "" : "col-span-2"} ${footerButton}`} />
        {!installed && (
          <Link to="/" className={footerButton}>
            <Plant aria-hidden="true" className="h-5 w-5" />
            Ver tienda
          </Link>
        )}
        <button type="button" onClick={handleLogout} className={`cursor-pointer ${footerButton}`}>
          <LogOut aria-hidden="true" className="h-5 w-5" />
          Cerrar sesión
        </button>
      </div>
      <p className="text-center font-Manrope text-xs text-black/40">
        <DevCredit prefix="Hecho por" />
      </p>
    </div>
  );
}
