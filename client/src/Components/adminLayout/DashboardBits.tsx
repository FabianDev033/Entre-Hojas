import { Link } from "react-router-dom";
import type { LowStockPlant } from "../../contexts/DashboardStatsContext";
import { lowStockLink } from "../../utils/dashboardFormat";

const percentage = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

/**
 * Variación contra el mes pasado como chip: sube en verde, baja en rojo,
 * "Nuevo" si el mes pasado fue 0 (en vez de un +100% engañoso) y
 * "Sin cambios" si los dos meses fueron 0.
 */
export function VariationChip({
  variation,
  current,
  previous,
  onDark = false,
  short = false,
}: {
  /** Porcentaje que ya calcula la API. */
  variation: number;
  current: number;
  previous: number;
  /** Sobre la tarjeta violeta de Ganancias del celu. */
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
  const label =
    tone === "up" ? "subió" : tone === "down" ? "bajó" : "igual";
  return (
    <span className="flex items-center gap-2 font-Manrope text-sm">
      <span
        className={`whitespace-nowrap rounded-full px-2 py-1 text-xs font-semibold leading-none ${colors}`}
        aria-label={text === "Nuevo" || text === "Sin cambios" ? undefined : `${label} ${percentage.format(Math.abs(variation))}%`}>
        {text}
      </span>
      {!short && <span className={onDark ? "text-bg-light/80" : "text-black/60"}>vs mes pasado</span>}
    </span>
  );
}

/** Fila de una planta en stock bajo: punto rojo si está agotada, ámbar si queda poco. */
function LowStockRow({ plant }: { plant: LowStockPlant }) {
  const out = plant.stock === 0;
  return (
    <li className="flex items-center gap-2 py-2 font-Manrope text-sm">
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${out ? "bg-cancel" : "bg-warn"}`} />
      <span className="truncate">{plant.nombre}</span>
      <span className={`ml-auto shrink-0 font-semibold tabular-nums ${out ? "text-cancel" : "text-warn"}`}>
        {out ? "Agotada" : `${plant.stock} u.`}
      </span>
      <span className="w-12 shrink-0 text-right text-xs tabular-nums text-black/50">mín {plant.stockMinimo}</span>
    </li>
  );
}

/** "Stock bajo" con las plantas más urgentes y el link a Productos ya filtrado. */
export function LowStockList({ plants, limit }: { plants: LowStockPlant[]; limit: number }) {
  return (
    <>
      {plants.length > 0 ? (
        <ul className="flex flex-col divide-y divide-black/10">
          {plants.slice(0, limit).map((plant) => (
            <LowStockRow key={plant.id} plant={plant} />
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-2 py-2 font-Manrope text-sm text-black/60">
          <span aria-hidden="true" className="size-2 rounded-full bg-primary-dark" />
          Todas las plantas tienen stock de sobra.
        </p>
      )}
      <Link
        to={lowStockLink}
        className="font-Manrope text-sm font-medium text-alt-dark underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-plum">
        {plants.length > limit
          ? `Ver las ${plants.length} en Productos →`
          : plants.length > 0
            ? "Ver en Productos →"
            : "Ir a Productos →"}
      </Link>
    </>
  );
}

/** Cantidad de plantas en stock bajo, al lado del título. */
export function LowStockCount({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="rounded-full bg-warn/20 px-2 py-1 font-Manrope text-xs font-semibold text-warn">
      {count}
    </span>
  );
}

/** Desempeño sin ventas: una franja chica en vez de media pantalla vacía. */
export function PerformanceEmpty() {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-dashed border-black/15 p-4">
      <svg viewBox="0 0 80 32" className="h-8 w-20 shrink-0" aria-hidden="true">
        <polyline
          points="0,28 16,22 32,25 48,14 64,17 80,6"
          fill="none"
          stroke="var(--chart-previous)"
          strokeWidth={2}
          strokeDasharray="4 4"
        />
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
