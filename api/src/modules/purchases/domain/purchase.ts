import { DomainError } from "../../../shared/domain/domain-error.js";
import { Money } from "../../../shared/domain/money.js";

export const purchaseItemTypes = ["planta", "maceta", "insumo", "herramienta", "otro"] as const;
export type PurchaseItemType = (typeof purchaseItemTypes)[number];

/** Límites de las columnas: DECIMAL(10,2) para montos e INT para stock y cantidades. */
export const maxAmount = Money.fromCents(9_999_999_999);
export const maxStock = 2_147_483_647;

/** Un renglón de compra. Solo los de tipo planta mueven inventario. */
export interface PurchaseLine {
  description: string;
  type: PurchaseItemType;
  quantity: number;
  unitPrice: Money;
  plantId: number | null;
}

/** Cabecera de una compra a un proveedor. */
export interface PurchaseDraft {
  date: string;
  supplier: string;
  notes: string;
  lines: PurchaseLine[];
}

/** Lo que importa del estado guardado para decidir si se puede tocar. */
export interface PurchaseState {
  voided: boolean;
  stockApplied: boolean;
  version: number;
}

export const purchaseErrors = {
  notFound: () => new DomainError("not_found", "purchase_not_found", "No se encontró la compra."),
  alreadyVoided: () => new DomainError("conflict", "purchase_voided", "La compra ya está anulada."),
  stale: () =>
    new DomainError(
      "conflict",
      "purchase_stale",
      "La compra cambió en otra sesión. Recargá antes de continuar.",
    ),
  totalTooHigh: () =>
    new DomainError("invalid", "purchase_total_too_high", "El total de la compra supera $ 99.999.999,99."),
  plantMissing: () =>
    new DomainError(
      "invalid",
      "purchase_plant_missing",
      "Una planta de la compra ya no existe. Revisá los ítems.",
    ),
  stockUnavailable: () =>
    new DomainError(
      "conflict",
      "purchase_stock_unavailable",
      "No se puede descontar el stock de esta compra: algunas unidades ya no están disponibles.",
    ),
  stockOverflow: () =>
    new DomainError("invalid", "purchase_stock_overflow", "La compra supera el stock máximo permitido."),
  invalidRange: () =>
    new DomainError("invalid", "purchase_invalid_range", "La fecha desde no puede ser posterior a hasta."),
};

export function lineSubtotal(line: PurchaseLine): Money {
  return line.unitPrice.times(line.quantity);
}

/** Total de la compra en centavos; nunca se confía en el total que manda el cliente. */
export function purchaseTotal(lines: readonly PurchaseLine[]): Money {
  const total = lines.reduce((sum, line) => sum.add(lineSubtotal(line)), Money.zero());
  if (total.cents > maxAmount.cents) throw purchaseErrors.totalTooHigh();
  return total;
}

/** Una compra anulada no se toca, y la versión tiene que ser la que vio quien edita. */
export function assertCanChange(state: PurchaseState, expectedVersion: number): void {
  if (state.voided) throw purchaseErrors.alreadyVoided();
  if (state.version !== expectedVersion) throw purchaseErrors.stale();
}

/** Unidades por planta, sumando renglones repetidos de la misma planta. */
export function unitsByPlant(lines: readonly PurchaseLine[]): Map<number, number> {
  const units = new Map<number, number>();
  for (const line of lines)
    if (line.plantId !== null) units.set(line.plantId, (units.get(line.plantId) ?? 0) + line.quantity);
  return units;
}

/**
 * Diferencia de stock entre la versión anterior de la compra y la nueva, por
 * planta y ordenada por id (el orden de los bloqueos evita deadlocks). Incluye
 * plantas con diferencia cero: igual hay que verificar que existan.
 */
export function stockChanges(
  before: readonly PurchaseLine[],
  after: readonly PurchaseLine[],
): { plantId: number; delta: number }[] {
  const previous = unitsByPlant(before);
  const next = unitsByPlant(after);
  return [...new Set([...previous.keys(), ...next.keys()])]
    .sort((a, b) => a - b)
    .map((plantId) => ({ plantId, delta: (next.get(plantId) ?? 0) - (previous.get(plantId) ?? 0) }));
}

/** Stock resultante de aplicar una diferencia; no puede quedar negativo ni pasarse del máximo. */
export function applyStockChange(current: number, delta: number): number {
  const stock = current + delta;
  if (stock < 0) throw purchaseErrors.stockUnavailable();
  if (stock > maxStock) throw purchaseErrors.stockOverflow();
  return stock;
}
