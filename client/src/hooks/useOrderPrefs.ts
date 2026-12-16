import { useSyncExternalStore } from "react";
import type { Order } from "../contexts/OrdersContext";
import type { CityFilter } from "../Components/orders/orderMeta";

// Preferencias de la pantalla de órdenes guardadas en este navegador:
// el filtro de ciudad y qué órdenes ya se abrieron (para el puntito de "nueva").
// Son por dispositivo a propósito: lo que Pedro abrió en el celu no lo abrió en la compu.

const cityKey = "entre-hojas:ordenes-ciudad";
const seenKey = "entre-hojas:ordenes-vistas";
/** Alcanza para semanas de órdenes; las más viejas ya no están en "En proceso". */
const maxSeen = 300;

type SeenState = { since: string; ids: number[] };

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

function read<T>(key: string): T | null {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sin localStorage dura hasta recargar.
  }
}

let city: CityFilter = (() => {
  const stored = read<CityFilter>(cityKey);
  return stored === "Villa Mercedes" || stored === "San Luis" ? stored : "all";
})();

// La primera vez no hay nada guardado: las órdenes anteriores a ese momento
// cuentan como vistas, para no llenar de puntitos la lista de entrada.
let seen: SeenState = (() => {
  const stored = read<SeenState>(seenKey);
  if (stored && typeof stored.since === "string" && Array.isArray(stored.ids)) return stored;
  const initial = { since: new Date().toISOString(), ids: [] };
  write(seenKey, initial);
  return initial;
})();
let seenIds = new Set(seen.ids);

export function useCityFilter() {
  const value = useSyncExternalStore(subscribe, () => city);
  const setCity = (next: CityFilter) => {
    city = next;
    write(cityKey, next);
    notify();
  };
  return [value, setCity] as const;
}

/** Orden nueva: entró después de empezar a usar esto y todavía no se abrió acá. */
export function useSeenOrders() {
  const current = useSyncExternalStore(subscribe, () => seenIds);
  const since = new Date(seen.since).getTime();
  const isNew = (order: Pick<Order, "id" | "fecha">) =>
    !current.has(order.id) && !!order.fecha && new Date(order.fecha).getTime() > since;
  const markSeen = (id: number) => {
    if (seenIds.has(id)) return;
    seen = { since: seen.since, ids: [...seen.ids, id].slice(-maxSeen) };
    seenIds = new Set(seen.ids);
    write(seenKey, seen);
    notify();
  };
  return { isNew, markSeen };
}
