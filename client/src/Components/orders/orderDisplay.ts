import { shortAddress } from "../../utils/location";
import type { Order as FullOrder, OrderStatus } from "../../contexts/OrdersContext";

type Order = Pick<
  FullOrder,
  "medioPago" | "cliente" | "latitud" | "longitud" | "direccion" | "fecha"
>;
type MessageOrder = Pick<
  FullOrder,
  "id" | "total" | "medioPago" | "cliente" | "direccion" | "items" | "combos"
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

/** Link de WhatsApp al teléfono del cliente (con código de país 54), con el mensaje ya escrito si se pasa. */
export function whatsappUrl(order: Order | undefined, text?: string): string | null {
  const phone = order?.cliente.telefono?.replace(/\D/g, "") ?? "";
  if (!phone) return null;
  const url = `https://wa.me/${phone.startsWith("54") ? phone : `54${phone.replace(/^0+/, "")}`}`;
  return text ? `${url}?text=${encodeURIComponent(text)}` : url;
}

const paidWith: Record<NonNullable<FullOrder["medioPago"]>, string> = {
  efectivo: "en efectivo",
  transferencia: "por transferencia",
  mercado_pago: "con Mercado Pago",
};

/**
 * Mensaje para mandarle al cliente por WhatsApp según el estado de la orden.
 * Va el primer nombre nomás: "Hola Lucía" queda más natural que el nombre completo.
 */
export function customerMessage(order: MessageOrder, status: OrderStatus): string {
  const name = order.cliente.nombre.trim().split(/\s+/)[0] ?? "";
  // Para el cliente va la ciudad completa (el panel la abrevia).
  const address = shortAddress(order.direccion);
  const to = address ? ` a ${address}` : "";
  switch (status) {
    case "pending": {
      const lines = [
        ...order.items.map(
          (item) => `• ${item.cantidad}x ${[item.familia, item.nombre].filter(Boolean).join(" ")}`,
        ),
        ...(order.combos ?? []).map((combo) => `• ${combo.cantidad}x ${combo.nombre}`),
      ];
      const payment = order.medioPago
        ? `Total: ${orderMoney.format(order.total)}, a pagar ${paidWith[order.medioPago]} al recibirlo.`
        : `Total: ${orderMoney.format(order.total)}.`;
      return [
        `Hola ${name}, te escribimos de Entre Hojas. Recibimos tu pedido #${order.id}:`,
        ...lines,
        payment,
        "En breve nos ponemos en contacto para coordinar la entrega.",
      ].join("\n");
    }
    case "ready":
      return `Hola ${name}, tu pedido #${order.id} ya está listo. Lo llevamos hoy${to}.`;
    case "shipped":
      return `Hola ${name}, tu pedido #${order.id} va en camino${to}.`;
    case "confirmed":
      return `Gracias por tu compra, ${name}. Cualquier duda con los cuidados, escribinos por acá. 🌿`;
    case "canceled":
      return `Hola ${name}, tuvimos que cancelar tu pedido #${order.id}. Si querés, lo armamos de otra forma.`;
  }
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

const cityAbbreviation: [string, string][] = [
  ["Villa Mercedes", "VM"],
  ["San Luis", "SL"],
];

/**
 * Dirección corta para el panel (ver shortAddress), con la ciudad abreviada:
 * "Guayaquil 66, Villa Mercedes" queda "Guayaquil 66, VM", así no se parte en dos renglones.
 */
export function orderAddress(order: Pick<Order, "direccion"> | undefined): string {
  const address = shortAddress(order?.direccion);
  if (!address) return "Sin dirección";
  for (const [city, short] of cityAbbreviation) {
    if (address === city) return short;
    if (address.endsWith(`, ${city}`)) return `${address.slice(0, -city.length)}${short}`;
  }
  return address;
}
