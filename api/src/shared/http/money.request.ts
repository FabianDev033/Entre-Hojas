import { Money } from "../domain/money.js";
import { maxAmount } from "../domain/limits.js";
import { HttpError } from "./http-error.js";

/**
 * Monto en pesos que manda el panel: un número de 0 a 99.999.999,99 con hasta
 * dos decimales. Se pasa a centavos acá, en la frontera; las reglas de negocio
 * (que un pack sea más barato, por ejemplo) las sigue aplicando el dominio.
 */
export function parseMoney(value: unknown, message: string): Money {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > maxAmount.toNumber() ||
    Math.abs(value * 100 - Math.round(value * 100)) > 0.00001
  ) {
    throw new HttpError(400, message);
  }
  return Money.fromCents(Math.round(value * 100));
}
