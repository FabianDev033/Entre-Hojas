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

/** Valida lo que manda el navegador. Solo acepta endpoints https: el servidor les hace requests. */
export function parsePushSubscription(input: unknown): PushSubscription {
  const { endpoint, keys } = (input ?? {}) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (typeof endpoint !== "string" || endpoint.length > maxEndpointLength) throw pushErrors.invalidSubscription();
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    throw pushErrors.invalidSubscription();
  }
  if (url.protocol !== "https:") throw pushErrors.invalidSubscription();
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

const money = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });

export function newOrderNotification(order: NewOrderSummary): PushNotification {
  const plants = order.plants === 1 ? "1 planta" : `${order.plants} plantas`;
  return {
    title: `Nueva orden #${order.id}`,
    body: `${order.customerName} · ${money.format(order.total)} · ${plants}`,
    url: "/admin/ordenes",
    tag: `orden-${order.id}`,
  };
}
