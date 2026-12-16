import { shortAddress } from "../../utils/location";
import type { Order as FullOrder } from "../../contexts/OrdersContext";

type Order = Pick<
  FullOrder,
  "medioPago" | "cliente" | "latitud" | "longitud" | "direccion" | "fecha"
>;

export const orderMoney = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

export function paymentLabel(order: Order | undefined): string {
  if (!order?.medioPago) return "Pago no informado";
  return {
    transferencia: "Transferencia",
    mercado_pago: "Mercado Pago",
    efectivo: "Efectivo",
  }[order.medioPago];
}

/** Link de WhatsApp al teléfono del cliente (con código de país 54). */
export function whatsappUrl(order: Order | undefined): string | null {
  const phone = order?.cliente.telefono?.replace(/\D/g, "") ?? "";
  if (!phone) return null;
  return `https://wa.me/${phone.startsWith("54") ? phone : `54${phone.replace(/^0+/, "")}`}`;
}

/** Link de Google Maps: usa las coordenadas si las hay, si no la dirección. */
export function mapsUrl(order: Order | undefined): string | null {
  const query =
    order?.latitud != null && order.longitud != null
      ? `${order.latitud},${order.longitud}`
      : order?.direccion;
  return query
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
    : null;
}

export function orderDate(order: Order | undefined): string {
  return order?.fecha
    ? order.fecha.slice(0, 10).split("-").reverse().join("/")
    : "Sin fecha";
}

/** Dirección corta para mostrar (ver shortAddress). */
export function orderAddress(order: Pick<Order, "direccion"> | undefined): string {
  return shortAddress(order?.direccion) || "Sin dirección";
}

/** true si el cliente marcó el pin: el link de Maps lleva a las coordenadas exactas. */
export function hasPin(order: Pick<Order, "latitud" | "longitud"> | undefined): boolean {
  return order?.latitud != null && order.longitud != null;
}
