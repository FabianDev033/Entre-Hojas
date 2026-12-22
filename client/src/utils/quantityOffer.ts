// Misma regla que el servidor (api/src/modules/catalog/domain/offer.ts). Acá solo
// sirve para mostrar el precio: el total que se cobra lo calcula el servidor.

/** Oferta por cantidad tal como la manda la tienda ("3 por $18.000"). */
export interface StoreOffer {
  cantidad: number;
  /** Precio del pack. */
  precio: number;
  hasta?: string | null;
  cupo?: number | null;
}

export interface OfferPricing {
  packs: number;
  total: number;
  discount: number;
}

const round = (value: number) => Math.round(value * 100) / 100;

/** Precio unitario que se cobra hoy (con el % de la planta). En centavos, para redondear igual que el servidor. */
export const discountedUnit = (price: number, discount: number) =>
  Math.round((Math.round(price * 100) * (100 - Math.max(0, discount))) / 100) / 100;

/**
 * Con 7 unidades y 3x$18.000: 2 packs + 1 unidad al precio unitario. Los packs
 * se limitan al cupo que queda, y si el pack no es más barato no se aplica.
 */
export function priceWithOffer(unit: number, quantity: number, offer: StoreOffer | null | undefined): OfferPricing {
  const regular = round(unit * quantity);
  if (!offer) return { packs: 0, total: regular, discount: 0 };
  const packs = Math.min(Math.floor(quantity / offer.cantidad), offer.cupo ?? Infinity);
  const total = round(packs * offer.precio + (quantity - packs * offer.cantidad) * unit);
  if (packs === 0 || total >= regular) return { packs: 0, total: regular, discount: 0 };
  return { packs, total, discount: round(regular - total) };
}

export const storeMoney = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});
