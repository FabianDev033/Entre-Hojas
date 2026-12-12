import { DomainError } from "../../../shared/domain/domain-error.js";
import { Money } from "../../../shared/domain/money.js";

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
}

export interface PricedLine {
  plantId: number;
  quantity: number;
  unitPrice: Money;
}

export interface PricedOrder {
  lines: PricedLine[];
  total: Money;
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
    new DomainError("not_found", "PLANT_NOT_FOUND", "One or more plants were not found."),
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
    new DomainError("conflict", "INSUFFICIENT_STOCK", "Insufficient stock for one or more plants."),
};

/** Suma las cantidades de una misma planta, manteniendo el orden del carrito. */
export function mergeLines(lines: OrderLine[]): OrderLine[] {
  const quantities = new Map<number, number>();
  for (const line of lines) {
    quantities.set(line.plantId, (quantities.get(line.plantId) ?? 0) + line.quantity);
  }
  return [...quantities].map(([plantId, quantity]) => ({ plantId, quantity }));
}

/**
 * Regla central del checkout: cada planta tiene que existir, estar visible y habilitada, y
 * tener stock suficiente. El precio unitario es el precio con su descuento.
 * Se valida en el orden del carrito, así el error corresponde al primer ítem que falla.
 */
export function priceOrder(lines: OrderLine[], plants: ReadonlyMap<number, PlantForSale>): PricedOrder {
  let total = Money.zero();
  const priced: PricedLine[] = [];
  for (const line of mergeLines(lines)) {
    const plant = plants.get(line.plantId);
    if (!plant) throw orderErrors.plantNotFound();
    if (!plant.visible) throw orderErrors.plantHidden();
    if (!plant.enabled) throw orderErrors.plantDisabled();
    if (plant.stock < line.quantity) throw orderErrors.insufficientStock();
    const unitPrice = plant.price.discount(plant.discountPercent);
    priced.push({ plantId: line.plantId, quantity: line.quantity, unitPrice });
    total = total.add(unitPrice.times(line.quantity));
  }
  return { lines: priced, total };
}
