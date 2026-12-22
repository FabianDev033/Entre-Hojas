import { DomainError } from "../../../shared/domain/domain-error.js";
import { maxUnitsPerPlant } from "../../../shared/domain/limits.js";
import type { Money } from "../../../shared/domain/money.js";

/**
 * Combo: un producto que agrupa plantas existentes ("Combo navidad = 1 potus +
 * 1 monstera") con un precio propio. No tiene stock: se vende mientras alcancen
 * sus plantas, y venderlo descuenta el stock de cada una. Puede llevar plantas
 * ocultas (se venden solo dentro del combo). `combosLeft` es el cupo opcional:
 * null = sin límite propio.
 */
export interface ComboItem {
  plantId: number;
  /** Unidades de esa planta en un combo. */
  quantity: number;
}

export interface ComboDetails {
  name: string;
  description: string | null;
  price: Money;
  /** Oculto = no aparece en la tienda ni se puede comprar. */
  visible: boolean;
  /** Va al carrusel del hero de la tienda. */
  featured: boolean;
  /** Último día de venta ("AAAA-MM-DD", hora de Argentina) o null. */
  endsOn: string | null;
  combosLeft: number | null;
  items: ComboItem[];
}

export const comboLimits = { maxPlants: 10, maxQuantity: maxUnitsPerPlant, maxCombosLeft: 100_000, nameLength: 100 } as const;

export const comboErrors = {
  comboNotFound: () => new DomainError("not_found", "COMBO_NOT_FOUND", "El combo no existe."),
  invalidName: () =>
    new DomainError("invalid", "combo_invalid_name", `El nombre es obligatorio (hasta ${comboLimits.nameLength} caracteres).`),
  invalidPrice: () => new DomainError("invalid", "combo_invalid_price", "El precio del combo debe ser mayor a cero."),
  tooFewUnits: () =>
    new DomainError(
      "invalid",
      "combo_too_few_units",
      "Un combo necesita al menos dos plantas, o una planta con cantidad 2 o más.",
    ),
  tooManyPlants: () =>
    new DomainError("invalid", "combo_too_many_plants", `Un combo lleva como mucho ${comboLimits.maxPlants} plantas distintas.`),
  invalidQuantity: () =>
    new DomainError(
      "invalid",
      "combo_invalid_quantity",
      `La cantidad de cada planta debe ser un entero entre 1 y ${comboLimits.maxQuantity}.`,
    ),
  repeatedPlant: () =>
    new DomainError("invalid", "combo_repeated_plant", "Cada planta va una sola vez en el combo (usá la cantidad)."),
  invalidCombosLeft: () =>
    new DomainError("invalid", "combo_invalid_cupo", "El cupo debe ser un entero de 0 en adelante, o vacío."),
  invalidEndDate: () => new DomainError("invalid", "combo_invalid_end", "La fecha de fin no es válida."),
  plantNotFound: () =>
    new DomainError("not_found", "PLANT_NOT_FOUND", "Una de las plantas del combo no existe."),
  // Checkout
  unavailable: () =>
    new DomainError(
      "conflict",
      "COMBO_UNAVAILABLE",
      "Uno de los combos ya no está disponible. Revisá tu carrito antes de continuar.",
    ),
  soldOut: () =>
    new DomainError("conflict", "COMBO_SOLD_OUT", "No quedan suficientes combos. Revisá tu carrito antes de continuar."),
};

const isDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

/** Reglas del combo al guardarlo desde el panel. */
export function comboDetails(details: ComboDetails): ComboDetails {
  const name = details.name.trim();
  if (!name || name.length > comboLimits.nameLength) throw comboErrors.invalidName();
  if (details.price.cents <= 0) throw comboErrors.invalidPrice();
  const { items } = details;
  if (items.length > comboLimits.maxPlants) throw comboErrors.tooManyPlants();
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > comboLimits.maxQuantity) {
      throw comboErrors.invalidQuantity();
    }
  }
  if (new Set(items.map((item) => item.plantId)).size !== items.length) throw comboErrors.repeatedPlant();
  if (items.reduce((units, item) => units + item.quantity, 0) < 2) throw comboErrors.tooFewUnits();
  const { combosLeft, endsOn } = details;
  if (
    combosLeft !== null &&
    (!Number.isInteger(combosLeft) || combosLeft < 0 || combosLeft > comboLimits.maxCombosLeft)
  ) {
    throw comboErrors.invalidCombosLeft();
  }
  if (endsOn !== null && !isDate(endsOn)) throw comboErrors.invalidEndDate();
  return { ...details, name, description: details.description?.trim() || null };
}

/** Si el combo está a la venta hoy: visible y sin vencer. El cupo y el stock se miran aparte. */
export function isComboOnSale(combo: Pick<ComboDetails, "visible" | "endsOn">, today: string): boolean {
  return combo.visible && (combo.endsOn === null || today <= combo.endsOn);
}

/** Lo que el combo necesita saber de cada planta para calcular cuántos se pueden vender. */
export interface ComboPlantStock {
  quantity: number;
  stock: number;
  enabled: boolean;
}

/**
 * Combos que se pueden vender: el mínimo, entre sus plantas, de stock ÷ cantidad,
 * limitado por el cupo. Una planta deshabilitada o sin stock deja el combo en 0:
 * el combo son sus plantas.
 */
export function combosAvailable(plants: readonly ComboPlantStock[], combosLeft: number | null): number {
  if (plants.length === 0) return 0;
  const byStock = Math.min(
    ...plants.map((plant) => (plant.enabled ? Math.floor(Math.max(plant.stock, 0) / plant.quantity) : 0)),
  );
  return combosLeft === null ? byStock : Math.min(byStock, combosLeft);
}
