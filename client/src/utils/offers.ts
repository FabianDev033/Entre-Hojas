/** Oferta por cantidad completa, como la devuelve el panel (`ofertaConfig`). */
export interface OfferConfig {
  cantidad: number;
  precio: number;
  hasta: string | null;
  cupo: number | null;
  activa: boolean;
  destacada: boolean;
  disponible: boolean;
}

/** Lo que se manda al guardar una oferta. */
export interface OfferInput {
  cantidad: number;
  precio: number;
  activa: boolean;
  destacada: boolean;
  hasta: string | null;
  cupo: number | null;
}

export const offerMoney = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

/** Día de hoy en Argentina ("AAAA-MM-DD"), igual que el servidor. */
export const todayInStore = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());

/** Estado para mostrar en el panel. El servidor decide `disponible`; esto solo explica por qué no. */
export function offerStatus(offer: OfferConfig): { label: string; tone: "ok" | "off" } {
  if (offer.disponible) return { label: "Disponible", tone: "ok" };
  if (!offer.activa) return { label: "Pausada", tone: "off" };
  if (offer.cupo === 0) return { label: "Agotada", tone: "off" };
  if (offer.hasta && offer.hasta < todayInStore()) return { label: "Vencida", tone: "off" };
  return { label: "No disponible", tone: "off" };
}

/** "3 x $18.000". */
export const offerTitle = (offer: { cantidad: number; precio: number }) =>
  `${offer.cantidad} x ${offerMoney.format(offer.precio)}`;

/** Precio unitario que se cobra hoy (precio con su %). */
export const unitPrice = (precio: number, discount: number) =>
  Math.round(precio * (1 - Math.max(0, discount) / 100) * 100) / 100;

/** "31/12" a partir de "2026-12-31". */
export const shortDate = (date: string) => date.slice(8, 10) + "/" + date.slice(5, 7);

export const toOfferInput = (offer: OfferConfig): OfferInput => ({
  cantidad: offer.cantidad,
  precio: offer.precio,
  activa: offer.activa,
  destacada: offer.destacada,
  hasta: offer.hasta,
  cupo: offer.cupo,
});
