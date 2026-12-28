import { DomainError } from "../../../shared/domain/domain-error.js";
import { maxUnitsPerOrder, maxUnitsPerPlant } from "../../../shared/domain/limits.js";
import { Money } from "../../../shared/domain/money.js";
import { todayInStore } from "../../../shared/domain/store-date.js";
import { isOfferAvailable, priceWithOffer, type QuantityOffer } from "../../catalog/domain/offer.js";
import { comboErrors, isComboOnSale, type ComboDetails, type ComboItem } from "../../catalog/domain/combo.js";

export const orderStatuses = [
  "pendiente",
  "listo",
  "enviado",
  "confirmado",
  "cancelado",
] as const;
export type OrderStatus = (typeof orderStatuses)[number];

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && orderStatuses.includes(value as OrderStatus);
}

/**
 * Flujo de una orden: pendiente → listo → enviado → confirmado. Se puede avanzar
 * salteando pasos (por ejemplo, retiro en el local: listo → confirmado), pero no
 * volver atrás. Se cancela desde cualquier estado menos confirmado.
 * Confirmado y cancelado son finales.
 */
const statusFlow: readonly OrderStatus[] = ["pendiente", "listo", "enviado", "confirmado"];

export function canChangeStatus(from: OrderStatus, to: OrderStatus): boolean {
  if (from === "confirmado" || from === "cancelado") return false;
  if (to === "cancelado") return true;
  return statusFlow.indexOf(to) > statusFlow.indexOf(from);
}

/** Cancelar devuelve al stock las unidades de la orden. */
export function restoresStock(to: OrderStatus): boolean {
  return to === "cancelado";
}

/** Una orden cuenta como venta cuando está confirmada. */
export const saleStatuses: readonly OrderStatus[] = ["confirmado"];

const trackingCodePattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** El código de seguimiento es un UUID aleatorio (v4). */
export const isTrackingCode = (value: unknown): value is string =>
  typeof value === "string" && trackingCodePattern.test(value);

export const paymentMethods = ["transferencia", "mercado_pago", "efectivo"] as const;
export type PaymentMethod = (typeof paymentMethods)[number];

export interface OrderLine {
  plantId: number;
  quantity: number;
}

/** Lo que el checkout necesita saber de una planta para venderla. */
export interface PlantForSale {
  id: number;
  price: Money;
  discountPercent: number;
  stock: number;
  enabled: boolean;
  /** Oculta en la tienda: no se vende aunque haya quedado en un carrito. */
  visible: boolean;
  /** Oferta por cantidad de la planta, si tiene (prendida o no). */
  offer?: SaleOffer | null;
}

export type SaleOffer = Pick<QuantityOffer, "quantity" | "packPrice" | "active" | "endsOn" | "packsLeft"> & { id: number };

export interface PricedLine {
  plantId: number;
  quantity: number;
  /** Precio unitario con el % de la planta. */
  unitPrice: Money;
  /** Oferta por cantidad aplicada a la línea; null si no llegó a la cantidad. */
  offer: { id: number; packs: number; discount: Money } | null;
}

/** Combo pedido en el carrito. */
export interface ComboLine {
  comboId: number;
  quantity: number;
}

/** Lo que el checkout necesita saber de un combo para venderlo. */
export interface ComboForSale extends Pick<ComboDetails, "visible" | "endsOn" | "combosLeft"> {
  id: number;
  name: string;
  price: Money;
  items: ComboItem[];
}

export interface PricedComboLine {
  comboId: number;
  name: string;
  quantity: number;
  /** Precio fijo de un combo: no le suman ofertas ni el % de sus plantas. */
  unitPrice: Money;
  /** Unidades de cada planta que salen por esta línea (cantidad del combo × cantidad de la planta). */
  plants: { plantId: number; quantity: number }[];
}

export interface PricedOrder {
  lines: PricedLine[];
  combos: PricedComboLine[];
  total: Money;
}

/** Unidades que salen del stock de cada planta: sueltas más las de los combos. */
export function stockDemand(order: {
  lines: readonly OrderLine[];
  combos: readonly { plants: readonly OrderLine[] }[];
}): OrderLine[] {
  return mergeLines([...order.lines, ...order.combos.flatMap((combo) => combo.plants)]);
}

export const orderErrors = {
  orderNotFound: () => new DomainError("not_found", "ORDER_NOT_FOUND", "Order not found."),
  invalidStatus: () => new DomainError("invalid", "INVALID_STATUS", "Invalid order status."),
  invalidTransition: (from: OrderStatus, to: OrderStatus) =>
    new DomainError(
      "conflict",
      "INVALID_STATUS_TRANSITION",
      `No se puede pasar una orden de "${from}" a "${to}".`,
    ),
  plantNotFound: () =>
    new DomainError("not_found", "PLANT_NOT_FOUND", "Uno de los productos ya no está disponible. Revisá tu carrito antes de continuar."),
  plantDisabled: () =>
    new DomainError(
      "conflict",
      "PLANT_DISABLED",
      "Uno de los productos está sin stock. Revisá tu carrito antes de continuar.",
    ),
  plantHidden: () =>
    new DomainError(
      "conflict",
      "PLANT_HIDDEN",
      "Uno de los productos ya no está disponible. Revisá tu carrito antes de continuar.",
    ),
  insufficientStock: () =>
    new DomainError(
      "conflict",
      "INSUFFICIENT_STOCK",
      "No queda stock para la cantidad que elegiste. Revisá tu carrito antes de continuar.",
    ),
  tooManyUnits: () =>
    new DomainError(
      "invalid",
      "TOO_MANY_UNITS",
      `Podés pedir hasta ${maxUnitsPerPlant} unidades de cada planta y ${maxUnitsPerOrder} por pedido. Si necesitás más, escribinos por WhatsApp.`,
    ),
};

/** Suma las cantidades de un mismo combo, manteniendo el orden del carrito. */
export function mergeComboLines(lines: readonly ComboLine[]): ComboLine[] {
  const quantities = new Map<number, number>();
  for (const line of lines) quantities.set(line.comboId, (quantities.get(line.comboId) ?? 0) + line.quantity);
  return [...quantities].map(([comboId, quantity]) => ({ comboId, quantity }));
}

/** Suma las cantidades de una misma planta, manteniendo el orden del carrito. */
export function mergeLines(lines: readonly OrderLine[]): OrderLine[] {
  const quantities = new Map<number, number>();
  for (const line of lines) {
    quantities.set(line.plantId, (quantities.get(line.plantId) ?? 0) + line.quantity);
  }
  return [...quantities].map(([plantId, quantity]) => ({ plantId, quantity }));
}

function checkOrderLimits(demand: ReadonlyMap<number, number>): void {
  const units = [...demand.values()];
  const total = units.reduce((sum, quantity) => sum + quantity, 0);
  if (total > maxUnitsPerOrder || units.some((quantity) => quantity > maxUnitsPerPlant)) throw orderErrors.tooManyUnits();
}

/** Combos del carrito y los combos bloqueados para venderlos. */
export interface ComboCart {
  lines: readonly ComboLine[];
  forSale: ReadonlyMap<number, ComboForSale>;
}

/**
 * Regla central del checkout: cada planta tiene que existir, estar visible y habilitada, y
 * tener stock suficiente. El precio unitario es el precio con su descuento %, y
 * si la planta tiene una oferta por cantidad disponible hoy se cobran los packs
 * a precio de oferta (ver priceWithOffer).
 *
 * Los combos se cobran a su precio fijo, sin ofertas encima. Tienen que estar a la
 * venta (visibles, sin vencer, con cupo) y sus plantas habilitadas; pueden llevar
 * plantas ocultas. El stock se valida contra el total de cada planta: las sueltas
 * más las que salen en combos. Las ofertas por cantidad cuentan solo las sueltas.
 * Ese mismo total por planta tiene que respetar los topes de un pedido.
 * Se valida en el orden del carrito, así el error corresponde al primer ítem que falla.
 */
export function priceOrder(
  lines: readonly OrderLine[],
  plants: ReadonlyMap<number, PlantForSale>,
  today: string = todayInStore(),
  combos: ComboCart = { lines: [], forSale: new Map() },
): PricedOrder {
  const comboLines = mergeComboLines(combos.lines).map((line) => {
    const combo = combos.forSale.get(line.comboId);
    if (!combo) throw comboErrors.comboNotFound();
    if (!isComboOnSale(combo, today)) throw comboErrors.unavailable();
    if (combo.combosLeft !== null && combo.combosLeft < line.quantity) throw comboErrors.soldOut();
    return { combo, quantity: line.quantity };
  });
  const looseLines = mergeLines(lines);
  const demand = new Map(
    stockDemand({
      lines: looseLines,
      combos: comboLines.map(({ combo, quantity }) => ({
        plants: combo.items.map((item) => ({ plantId: item.plantId, quantity: item.quantity * quantity })),
      })),
    }).map((line) => [line.plantId, line.quantity]),
  );
  checkOrderLimits(demand);
  const checkStock = (plant: PlantForSale) => {
    if (plant.stock < (demand.get(plant.id) ?? 0)) throw orderErrors.insufficientStock();
  };

  let total = Money.zero();
  const priced: PricedLine[] = [];
  for (const line of looseLines) {
    const plant = plants.get(line.plantId);
    if (!plant) throw orderErrors.plantNotFound();
    if (!plant.visible) throw orderErrors.plantHidden();
    if (!plant.enabled) throw orderErrors.plantDisabled();
    checkStock(plant);
    const unitPrice = plant.price.discount(plant.discountPercent);
    const offer = plant.offer && isOfferAvailable(plant.offer, today) ? plant.offer : null;
    const pricing = priceWithOffer(unitPrice, line.quantity, offer);
    priced.push({
      plantId: line.plantId,
      quantity: line.quantity,
      unitPrice,
      offer: offer && pricing.packs > 0 ? { id: offer.id, packs: pricing.packs, discount: pricing.discount } : null,
    });
    total = total.add(pricing.total);
  }

  const pricedCombos: PricedComboLine[] = [];
  for (const { combo, quantity } of comboLines) {
    for (const item of combo.items) {
      const plant = plants.get(item.plantId);
      if (!plant) throw orderErrors.plantNotFound();
      if (!plant.enabled) throw orderErrors.plantDisabled();
      checkStock(plant);
    }
    pricedCombos.push({
      comboId: combo.id,
      name: combo.name,
      quantity,
      unitPrice: combo.price,
      plants: combo.items.map((item) => ({ plantId: item.plantId, quantity: item.quantity * quantity })),
    });
    total = total.add(combo.price.times(quantity));
  }
  return { lines: priced, combos: pricedCombos, total };
}
