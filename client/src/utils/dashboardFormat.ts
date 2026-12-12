import type { MetricPeriod } from "../contexts/DashboardStatsContext";

export const money = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

/** Valor del mes anterior según el historial (el último es el mes en curso). */
export const previousOf = (history: MetricPeriod[] | undefined) => history?.at(-2)?.value ?? 0;

/** "gordo" → "Gordo". */
export const capitalize = (text: string | undefined) => (text ? text.replace(/^./, (char) => char.toUpperCase()) : "");

/** "Sábado, 12 de diciembre". */
export const todayLabel = () =>
  capitalize(new Date().toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }));

/** Productos con el filtro "Stock bajo" ya puesto. */
export const lowStockLink = "/admin/productos?filtro=stock-bajo";
