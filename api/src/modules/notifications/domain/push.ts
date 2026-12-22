import { DomainError } from "../../../shared/domain/domain-error.js";

/** Lo que entrega `PushSubscription.toJSON()` en el navegador: a dónde mandar y con qué claves cifrar. */
export interface PushSubscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** El aviso tal como lo muestra el service worker. */
export interface PushNotification {
  title: string;
  body: string;
  /** Página del panel que se abre al tocar el aviso. */
  url: string;
  /** Avisos con el mismo tag se reemplazan en vez de apilarse. */
  tag: string;
}

export const pushErrors = {
  invalidSubscription: () =>
    new DomainError("invalid", "invalid_push_subscription", "La suscripción de notificaciones no es válida."),
  subscriptionNotFound: () =>
    new DomainError("not_found", "push_subscription_not_found", "Este dispositivo no está suscripto."),
  pushDisabled: () =>
    new DomainError("not_found", "push_disabled", "Las notificaciones push no están configuradas en el servidor."),
};

const maxEndpointLength = 500;
const maxKeyLength = 255;
const isKey = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= maxKeyLength && /^[A-Za-z0-9_-]+=*$/.test(value);

/** Servicios de push de los navegadores: Chrome y derivados, Firefox, Safari y Edge. */
const pushServices = /^(fcm\.googleapis\.com|.+\.push\.services\.mozilla\.com|.+\.push\.apple\.com|.+\.notify\.windows\.com)$/;

/**
 * Valida lo que manda el navegador. El servidor le hace requests al endpoint: solo
 * acepta los servicios de push conocidos, para que no se pueda apuntar a otro lado.
 */
export function parsePushSubscription(input: unknown): PushSubscription {
  const { endpoint, keys } = (input ?? {}) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (typeof endpoint !== "string" || endpoint.length > maxEndpointLength) throw pushErrors.invalidSubscription();
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    throw pushErrors.invalidSubscription();
  }
  if (url.protocol !== "https:" || url.port || !pushServices.test(url.hostname)) throw pushErrors.invalidSubscription();
  if (!isKey(keys?.p256dh) || !isKey(keys?.auth)) throw pushErrors.invalidSubscription();
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
}

/** Lo mínimo de una orden para armar el aviso. */
export interface NewOrderSummary {
  id: number;
  total: number;
  customerName: string;
  plants: number;
}

const maxNameLength = 28;

/** El celular corta los avisos largos: se recorta el nombre para que entre el resto. */
const shortName = (name: string) => {
  const clean = name.trim();
  if (clean.length <= maxNameLength) return clean;
  // Corta en un espacio para no dejar una palabra por la mitad.
  const cut = clean.slice(0, maxNameLength);
  return `${cut.slice(0, cut.lastIndexOf(" ") > maxNameLength / 2 ? cut.lastIndexOf(" ") : maxNameLength - 1)}…`;
};

const money = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });

export function newOrderNotification(order: NewOrderSummary): PushNotification {
  const plants = order.plants === 1 ? "1 planta" : `${order.plants} plantas`;
  return {
    title: `Nueva orden #${order.id}`,
    body: `${shortName(order.customerName)} · ${money.format(order.total)} · ${plants}`,
    url: "/admin/ordenes",
    tag: `orden-${order.id}`,
  };
}

/** Planta que acaba de quedar con stock bajo por una venta. */
export interface LowStockPlant {
  plantId: number;
  nombre: string;
  stock: number;
}

/** Abre el inventario filtrado en las plantas con stock bajo. */
export const lowStockUrl = "/admin/productos?filtro=stock-bajo";

export function lowStockNotification(plant: LowStockPlant): PushNotification {
  const left = plant.stock === 1 ? "Queda 1 unidad" : `Quedan ${plant.stock} unidades`;
  return {
    title: plant.stock <= 0 ? `Sin stock: ${shortName(plant.nombre)}` : `Stock bajo: ${shortName(plant.nombre)}`,
    body: plant.stock <= 0 ? "Se vendió la última." : `${left}.`,
    url: lowStockUrl,
    // Uno por planta: si dos órdenes seguidas avisan la misma, el segundo reemplaza al primero.
    tag: `stock-bajo-${plant.plantId}`,
  };
}
