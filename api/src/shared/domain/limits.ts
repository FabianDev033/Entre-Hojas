import { Money } from "./money.js";

/** Límites de las columnas: DECIMAL(10,2) para montos e INT para stock y cantidades. */
export const maxAmount = Money.fromCents(9_999_999_999);
export const maxStock = 2_147_483_647;
