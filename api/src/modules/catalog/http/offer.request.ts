import { HttpError } from "../../../shared/http/http-error.js";
import { Money } from "../../../shared/domain/money.js";
import type { QuantityOffer } from "../domain/offer.js";

// Validación de forma del formulario de oferta (frontera). Las reglas de negocio
// (cantidad mínima, que el pack sea más barato, cupo, fecha) las aplica el dominio.

const allowedFields = ["cantidad", "precio", "activa", "destacada", "hasta", "cupo"];

export function parseOffer(body: unknown): QuantityOffer {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Datos de oferta inválidos.");
  const input = body as Record<string, unknown>;
  if (Object.keys(input).some((key) => !allowedFields.includes(key))) {
    throw new HttpError(400, "La oferta no admite otros campos.");
  }
  const { cantidad, precio, activa, destacada, hasta, cupo } = input;
  if (typeof cantidad !== "number") throw new HttpError(400, "La cantidad debe ser un número.");
  if (
    typeof precio !== "number" ||
    !Number.isFinite(precio) ||
    precio > 99_999_999.99 ||
    Math.abs(precio * 100 - Math.round(precio * 100)) > 0.00001
  ) {
    throw new HttpError(400, "El precio del pack debe ser un número con hasta dos decimales.");
  }
  if (typeof activa !== "boolean") throw new HttpError(400, "activa debe ser verdadero o falso.");
  if (destacada !== undefined && typeof destacada !== "boolean") {
    throw new HttpError(400, "destacada debe ser verdadero o falso.");
  }
  if (hasta !== undefined && hasta !== null && typeof hasta !== "string") {
    throw new HttpError(400, "hasta debe ser una fecha AAAA-MM-DD o null.");
  }
  if (cupo !== undefined && cupo !== null && typeof cupo !== "number") {
    throw new HttpError(400, "El cupo debe ser un número o null.");
  }
  return {
    quantity: cantidad,
    packPrice: Money.fromCents(Math.round(precio * 100)),
    active: activa,
    featured: destacada ?? false,
    endsOn: hasta || null,
    packsLeft: cupo ?? null,
  };
}
