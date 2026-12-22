import { Money } from "./money.js";

/** Límites de las columnas: DECIMAL(10,2) para montos e INT para stock y cantidades. */
export const maxAmount = Money.fromCents(9_999_999_999);
export const maxStock = 2_147_483_647;

/**
 * Topes de un pedido de la tienda, contando las plantas que salen en combos. El
 * checkout es anónimo y descuenta stock al momento: sin tope, un solo pedido
 * vacía el catálogo. Las compras más grandes se coordinan por WhatsApp.
 * El client repite estos números en `utils/orderLimits.ts`.
 */
export const maxUnitsPerPlant = 10;
export const maxUnitsPerOrder = 30;
