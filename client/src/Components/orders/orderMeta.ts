// Datos de la tarjeta de orden que se sacan de la orden misma: ciudad, barrio,
// hora y color del estado. Los comparten la vista de columnas (compu) y la lista (celu).
import type { Order, OrderStatus } from "../../contexts/OrdersContext";
import {
  getDeliveryCityFromAddress,
  getDeliveryCityFromCoordinates,
  shortAddress,
  type DeliveryCity,
} from "../../utils/location";

export type CityFilter = "all" | DeliveryCity;

export const cityFilters: { id: CityFilter; label: string }[] = [
  { id: "all", label: "Todas" },
  { id: "Villa Mercedes", label: "VM" },
  { id: "San Luis", label: "San Luis" },
];

export const cityShort: Record<DeliveryCity, string> = {
  "Villa Mercedes": "VM",
  "San Luis": "SL",
};

/** Ciudad de la orden: por el texto de la dirección y, si no lo dice, por el pin. */
export function orderCity(
  order: Pick<Order, "direccion" | "latitud" | "longitud">,
): DeliveryCity | null {
  const byAddress = order.direccion ? getDeliveryCityFromAddress(order.direccion) : null;
  if (byAddress) return byAddress;
  if (order.latitud != null && order.longitud != null) {
    return getDeliveryCityFromCoordinates(order.latitud, order.longitud);
  }
  return null;
}

export function matchesCity(order: Order, city: CityFilter) {
  return city === "all" || orderCity(order) === city;
}

/**
 * Lo que va debajo del nombre: el barrio si el cliente lo escribió ("B° Feliciano"),
 * si no la calle ("Guayaquil 66"). La ciudad ya la dice el chip.
 */
export function orderPlace(order: Pick<Order, "direccion">): string {
  const parts = shortAddress(order.direccion)
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part && part !== "Villa Mercedes" && part !== "San Luis");
  return parts.find((part) => /^(b°|bº|barrio|bo\.)\s*/i.test(part)) ?? parts[0] ?? "";
}

/** Hoy: la hora ("13:55"). Ayer: "Ayer". Antes: el día ("12/12"). */
export function orderTime(order: Pick<Order, "fecha">, now = new Date()): string {
  if (!order.fecha) return "";
  const date = new Date(order.fecha);
  if (Number.isNaN(date.getTime())) return "";
  const day = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const diffDays = Math.round((day(now) - day(date)) / 86_400_000);
  if (diffDays === 0) {
    return date.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });
  }
  if (diffDays === 1) return "Ayer";
  return date.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" });
}

/** Barra de la izquierda: el color dice en qué estado está la orden. */
export const statusBar: Record<OrderStatus, string> = {
  pending: "bg-warn",
  ready: "bg-secondary",
  shipped: "bg-plum",
  confirmed: "bg-primary-dark",
  canceled: "bg-black/30",
};

/** Cuántas órdenes hay en total y en cada ciudad (para los chips del filtro). */
export function countByCity(orders: Order[]): Record<CityFilter, number> {
  const counts: Record<CityFilter, number> = { all: orders.length, "Villa Mercedes": 0, "San Luis": 0 };
  for (const order of orders) {
    const city = orderCity(order);
    if (city) counts[city] += 1;
  }
  return counts;
}
