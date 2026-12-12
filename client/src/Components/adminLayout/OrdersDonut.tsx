import type { OrderSummary } from "../../contexts/DashboardStatsContext";

const percentage = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });

/** Las órdenes que todavía no terminaron (ni confirmadas ni canceladas). */
const inProgressCount = (summary: OrderSummary) =>
  summary.pendiente + summary.listo + summary.enviado;

// Colores por variable CSS para que cambien solos con el tema oscuro.
const slices = [
  { key: "confirmadas", label: "Confirmadas", color: "var(--pri2)", dot: "bg-primary-dark" },
  { key: "enCurso", label: "En curso", color: "var(--alt2)", dot: "bg-alt" },
  { key: "canceladas", label: "Canceladas", color: "var(--cancel)", dot: "bg-cancel" },
] as const;

const RADIUS = 44;
const STROKE = 9;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
// Espacio entre cortes, en largo de arco.
const GAP = 3;

/**
 * Resumen de órdenes como dona: el total va en el centro y los cortes son
 * confirmadas, en curso y canceladas, con una leyenda de cantidad y %.
 */
export default function OrdersDonut({
  summary,
  size = "md",
}: {
  summary: OrderSummary | null | undefined;
  /** md = tarjeta del escritorio, lg = celular. */
  size?: "md" | "lg";
}) {
  const counts = {
    confirmadas: summary?.confirmado ?? 0,
    enCurso: summary ? inProgressCount(summary) : 0,
    canceladas: summary?.cancelado ?? 0,
  };
  const total = counts.confirmadas + counts.enCurso + counts.canceladas;
  const visible = slices.filter((slice) => counts[slice.key] > 0);
  const gap = visible.length > 1 ? GAP : 0;

  const lengths = visible.map((slice) => (counts[slice.key] / total) * CIRCUMFERENCE);
  const arcs = visible.map((slice, index) => ({
    ...slice,
    dash: Math.max(lengths[index] - gap, 0),
    // Cada corte arranca donde terminan los anteriores.
    offset: lengths.slice(0, index).reduce((sum, length) => sum + length, 0),
  }));

  const share = (value: number) =>
    total === 0 ? "0%" : `${percentage.format((value / total) * 100)}%`;

  const ringSize = size === "lg" ? "size-28 min-[400px]:size-32" : "size-28";

  return (
    <div className="flex items-center gap-2 min-[400px]:gap-4">
      <div className={`relative shrink-0 ${ringSize}`}>
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
          <circle
            cx="50"
            cy="50"
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            className="stroke-bg-darker/60"
          />
          {arcs.map((arc) => (
            <circle
              key={arc.key}
              cx="50"
              cy="50"
              r={RADIUS}
              fill="none"
              stroke={arc.color}
              strokeWidth={STROKE}
              strokeDasharray={`${arc.dash} ${CIRCUMFERENCE}`}
              strokeDashoffset={-arc.offset}
              className="transition-[stroke-dasharray,stroke-dashoffset] duration-500"
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {total === 0 ? (
            <span className="px-4 font-Manrope text-xs leading-tight text-black/60">
              Sin órdenes todavía
            </span>
          ) : (
            <>
              <span className="font-Manrope text-2xl font-semibold leading-none tabular-nums">
                {total}
              </span>
              <span className="mt-1 font-Manrope text-xs leading-none text-black/60">
                {total === 1 ? "orden" : "órdenes"}
              </span>
            </>
          )}
        </div>
      </div>
      <ul
        className="flex min-w-0 flex-1 flex-col gap-2 font-Manrope text-sm"
        aria-label={`${total} órdenes en total`}>
        {slices.map((slice) => (
          <li key={slice.key} className="flex items-center gap-2">
            <span aria-hidden="true" className={`size-3 shrink-0 rounded-full ${slice.dot}`} />
            <span className="truncate">{slice.label}</span>
            <span className="ml-auto font-medium tabular-nums">{counts[slice.key]}</span>
            <span className="w-9 text-right tabular-nums text-black/60">
              {share(counts[slice.key])}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
