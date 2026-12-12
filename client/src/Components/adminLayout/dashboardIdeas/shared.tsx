import { useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { API_BASE_URL } from "../../../utils/apiBaseUrl";
import type { Product } from "../../../contexts/ProductsContext";
import type { MetricPeriod } from "../../../contexts/DashboardStatsContext";

export const money = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});
const percentage = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

/** Valor del mes anterior según el historial (el último es el mes en curso). */
export const previousOf = (history: MetricPeriod[] | undefined) =>
  history?.at(-2)?.value ?? 0;

/**
 * Variación contra el mes pasado como chip: sube en verde, baja en rojo,
 * "Nuevo" si el mes pasado fue 0 (en vez de un +100% engañoso) y
 * "Sin cambios" si los dos son 0.
 */
export function VariationChip({
  variation,
  current,
  previous,
  onDark = false,
  short = false,
}: {
  variation: number;
  current: number;
  previous: number;
  onDark?: boolean;
  /** Sin el "vs mes pasado" (tarjetas angostas del celu). */
  short?: boolean;
}) {
  let text: string;
  let tone: "up" | "down" | "flat";
  if (previous === 0 && current === 0) {
    text = "Sin cambios";
    tone = "flat";
  } else if (previous === 0) {
    text = "Nuevo";
    tone = "up";
  } else if (variation === 0) {
    text = "0%";
    tone = "flat";
  } else {
    text = `${variation > 0 ? "▲" : "▼"} ${percentage.format(Math.abs(variation))}%`;
    tone = variation > 0 ? "up" : "down";
  }
  const colors = onDark
    ? "bg-bg-light/20 text-bg-light"
    : tone === "up"
      ? "bg-primary/25 text-primary-dark"
      : tone === "down"
        ? "bg-rose/50 text-cancel"
        : "bg-bg-darker/60 text-black/70";
  return (
    <span className="flex items-center gap-2 font-Manrope text-sm">
      <span className={`whitespace-nowrap rounded-full px-2 py-1 text-xs font-semibold leading-none ${colors}`}>
        {text}
      </span>
      {!short && <span className={onDark ? "text-bg-light/80" : "text-black/60"}>vs mes pasado</span>}
    </span>
  );
}

/** Línea de tendencia mini (últimos meses), sin ejes: solo la forma. */
export function Sparkline({
  values,
  className = "",
  stroke = "var(--alt2)",
}: {
  values: number[];
  className?: string;
  stroke?: string;
}) {
  // Con menos de dos meses con datos no hay tendencia que mostrar.
  if (values.filter((value) => value > 0).length < 2) return null;
  const max = Math.max(...values, 1);
  const width = 100;
  const height = 32;
  const step = width / (values.length - 1);
  const points = values.map((value, index) => [index * step, height - 4 - (value / max) * (height - 8)]);
  const line = points.map(([x, y]) => `${x},${y}`).join(" ");
  const area = `0,${height} ${line} ${width},${height}`;
  const [lastX, lastY] = points[points.length - 1];
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true" className={className}>
      <polygon points={area} fill={stroke} opacity={0.12} />
      <polyline points={line} fill="none" stroke={stroke} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <circle cx={lastX} cy={lastY} r={2.5} fill={stroke} />
    </svg>
  );
}

/** Plantas en stock bajo (umbral por planta de Productos), de la más urgente a la menos. */
export function useLowStock() {
  const [plants, setPlants] = useState<Product[] | null>(null);
  useEffect(() => {
    let active = true;
    axios
      .get<Product[]>(`${API_BASE_URL}/api/productos/inventario`, { withCredentials: true })
      .then(({ data }) => {
        if (!active) return;
        setPlants(
          data
            .filter((plant) => plant.stockBajo)
            .sort((a, b) => a.stock / a.stockMinimo - b.stock / b.stockMinimo),
        );
      })
      .catch(() => active && setPlants([]));
    return () => {
      active = false;
    };
  }, []);
  return plants;
}

export const lowStockLink = "/admin/productos?filtro=stock-bajo";

/** Fila de una planta en stock bajo: punto rojo si está agotada, ámbar si queda poco. */
export function LowStockRow({ plant, bar = false }: { plant: Product; bar?: boolean }) {
  const out = plant.stock === 0;
  const fill = Math.min(plant.stock / Math.max(plant.stockMinimo * 2, 1), 1) * 100;
  return (
    <li className="flex flex-col gap-1 py-2">
      <div className="flex items-center gap-2 font-Manrope text-sm">
        <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${out ? "bg-cancel" : "bg-warn"}`} />
        <span className="truncate">{plant.nombre}</span>
        <span className={`ml-auto shrink-0 tabular-nums font-semibold ${out ? "text-cancel" : "text-warn"}`}>
          {out ? "Agotada" : `${plant.stock} u.`}
        </span>
        <span className="w-12 shrink-0 text-right text-xs tabular-nums text-black/50">mín {plant.stockMinimo}</span>
      </div>
      {bar && (
        <div className="ml-4 h-1 overflow-hidden rounded-full bg-bg-darker/60">
          <div className={`h-full rounded-full ${out ? "bg-cancel" : "bg-warn"}`} style={{ width: `${Math.max(fill, out ? 0 : 4)}%` }} />
        </div>
      )}
    </li>
  );
}

export function LowStockEmpty() {
  return (
    <p className="flex items-center gap-2 py-2 font-Manrope text-sm text-black/60">
      <span aria-hidden="true" className="size-2 rounded-full bg-primary-dark" />
      Todas las plantas tienen stock de sobra.
    </p>
  );
}

export function SeeProductsLink({ count }: { count: number }) {
  return (
    <Link
      to={lowStockLink}
      className="font-Manrope text-sm font-medium text-alt-dark underline-offset-4 hover:underline">
      {count > 0 ? `Ver las ${count} en Productos →` : "Ir a Productos →"}
    </Link>
  );
}

export const greeting = (name: string | undefined) =>
  name ? name.replace(/^./, (char) => char.toUpperCase()) : "";

export const todayLabel = () =>
  new Date()
    .toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" })
    .replace(/^./, (char) => char.toUpperCase());

/** Desempeño sin ventas: una franja chica en vez de media pantalla vacía. */
export function PerformanceEmpty() {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-dashed border-black/15 px-4 py-4">
      <svg viewBox="0 0 80 32" className="h-8 w-20 shrink-0" aria-hidden="true">
        <polyline points="0,28 16,22 32,25 48,14 64,17 80,6" fill="none" stroke="var(--chart-previous)" strokeWidth={2} strokeDasharray="4 4" />
      </svg>
      <div className="flex flex-col gap-1">
        <span className="font-Outfit text-base text-black/80">Todavía no hay ventas para comparar</span>
        <span className="font-Manrope text-sm text-black/50">
          Cuando confirmes órdenes, acá vas a ver este mes contra el anterior.
        </span>
      </div>
    </div>
  );
}
