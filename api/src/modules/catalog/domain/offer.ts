import { DomainError } from "../../../shared/domain/domain-error.js";
import { maxUnitsPerPlant } from "../../../shared/domain/limits.js";
import { Money } from "../../../shared/domain/money.js";

/**
 * Oferta por cantidad de una planta ("3 potus por $18.000"). Cada planta tiene
 * como mucho una. Llevando `quantity` unidades se paga `packPrice` por ese
 * pack; lo que sobra se cobra al precio normal. `packsLeft` es el cupo
 * opcional de packs: null = sin límite propio (la limita el stock de la planta).
 */
export interface QuantityOffer {
  quantity: number;
  packPrice: Money;
  active: boolean;
  /** Va al hero de la tienda. Hay como mucho una destacada. */
  featured: boolean;
  /** Último día de la oferta ("AAAA-MM-DD", hora de Argentina) o null. */
  endsOn: string | null;
  packsLeft: number | null;
}

export const offerLimits = { minQuantity: 2, maxQuantity: maxUnitsPerPlant, maxPacks: 100_000 } as const;

export const offerErrors = {
  invalidQuantity: () =>
    new DomainError(
      "invalid",
      "offer_invalid_quantity",
      `La cantidad de la oferta debe ser un entero entre ${offerLimits.minQuantity} y ${offerLimits.maxQuantity}.`,
    ),
  invalidPrice: () =>
    new DomainError("invalid", "offer_invalid_price", "El precio del pack debe ser mayor a cero."),
  notCheaper: () =>
    new DomainError(
      "invalid",
      "offer_not_cheaper",
      "El precio del pack tiene que ser menor que comprar esas unidades por separado.",
    ),
  invalidPacks: () =>
    new DomainError("invalid", "offer_invalid_packs", "El cupo de packs debe ser un entero de 0 en adelante, o vacío."),
  invalidEndDate: () =>
    new DomainError("invalid", "offer_invalid_end", "La fecha de fin no es válida."),
  offerNotFound: () => new DomainError("not_found", "offer_not_found", "Esta planta no tiene oferta."),
};

const isDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

/**
 * Valida una oferta contra el precio unitario que se cobra hoy (con el % de la
 * planta): el pack tiene que salir más barato que las unidades sueltas.
 */
export function quantityOffer(offer: QuantityOffer, unitPrice: Money): QuantityOffer {
  const { quantity, packPrice, packsLeft, endsOn } = offer;
  if (!Number.isInteger(quantity) || quantity < offerLimits.minQuantity || quantity > offerLimits.maxQuantity) {
    throw offerErrors.invalidQuantity();
  }
  if (packPrice.cents <= 0) throw offerErrors.invalidPrice();
  if (packPrice.cents >= unitPrice.times(quantity).cents) throw offerErrors.notCheaper();
  if (packsLeft !== null && (!Number.isInteger(packsLeft) || packsLeft < 0 || packsLeft > offerLimits.maxPacks)) {
    throw offerErrors.invalidPacks();
  }
  if (endsOn !== null && !isDate(endsOn)) throw offerErrors.invalidEndDate();
  return offer;
}

/** Si la oferta se puede usar hoy: prendida, sin vencer y con cupo. */
export function isOfferAvailable(
  offer: Pick<QuantityOffer, "active" | "endsOn" | "packsLeft">,
  today: string,
): boolean {
  return offer.active && (offer.endsOn === null || today <= offer.endsOn) && (offer.packsLeft === null || offer.packsLeft > 0);
}

export interface OfferPricing {
  /** Packs a precio de oferta. 0 si no llega a la cantidad o no conviene. */
  packs: number;
  total: Money;
  /** Lo que se ahorra frente a pagar todo al precio unitario. */
  discount: Money;
}

/**
 * Regla de precio: con 7 unidades y una oferta 3x$18.000 se cobran 2 packs y
 * 1 unidad al precio unitario. Los packs se limitan al cupo que queda. Si el
 * pack no es más barato (por ejemplo, porque después subió el % de la planta),
 * no se aplica.
 */
export function priceWithOffer(
  unitPrice: Money,
  quantity: number,
  offer: Pick<QuantityOffer, "quantity" | "packPrice" | "packsLeft"> | null,
): OfferPricing {
  const regular = unitPrice.times(quantity);
  if (!offer) return { packs: 0, total: regular, discount: Money.zero() };
  const packs = Math.min(Math.floor(quantity / offer.quantity), offer.packsLeft ?? Infinity);
  const total = offer.packPrice.times(packs).add(unitPrice.times(quantity - packs * offer.quantity));
  if (packs === 0 || total.cents >= regular.cents) return { packs: 0, total: regular, discount: Money.zero() };
  return { packs, total, discount: regular.subtract(total) };
}
