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

/**
 * Dirección corta para mostrar: calle y número + ciudad de entrega.
 * La dirección guardada viene del geocoder más la ciudad elegida
 * (p. ej. "Guayaquil 66, D5732 Villa Mercedes, San Luis, Villa Mercedes"),
 * así que se queda con la calle y con "Villa Mercedes" o "San Luis".
 */
export function orderAddress(order: Order | undefined): string {
  const parts =
    order?.direccion
      ?.split(",")
      .map((part) => part.trim())
      .filter(Boolean) ?? [];
  if (parts.length === 0) return "Sin dirección";

  const street = parts[0].replace(/^[A-Z]\d{4}\s*/, "");
  const rest = parts.slice(1).join(" ").toLowerCase();
  const city = rest.includes("villa mercedes")
    ? "Villa Mercedes"
    : rest.includes("san luis")
      ? "San Luis"
      : null;

  return city && street.toLowerCase() !== city.toLowerCase()
    ? `${street}, ${city}`
    : street;
}
