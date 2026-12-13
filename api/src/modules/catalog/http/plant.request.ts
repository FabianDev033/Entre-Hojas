import { HttpError } from "../../../shared/http/http-error.js";
import { Money } from "../../../shared/domain/money.js";
import { maxStock, plantDetails, type PlantDetails } from "../domain/plant.js";

// Validación del formulario del editor (frontera). Las reglas de negocio de la
// ficha (etiquetas, opciones, oferta) las aplica el dominio en plantDetails().

const textLimits = {
  nombre: 100, familia: 100, etiqueta: 50, origen: 100, tipo: 50,
  iluminacion: 50, resistencia: 50, tamano: 50, cuidado: 65_535, descripcion: 65_535,
} as const;
const allowedFields = [...Object.keys(textLimits), "precio", "discount", "etiquetas", "petFriendly", "habilitado", "visible", "stockMinimo", "imagenesEliminadas"];

export function parseEnabled(value: unknown): boolean {
  if (typeof value !== "boolean") throw new HttpError(400, "habilitado debe ser verdadero o falso.");
  return value;
}

export function parseVisible(value: unknown): boolean {
  if (typeof value !== "boolean") throw new HttpError(400, "visible debe ser verdadero o falso.");
  return value;
}

export function parseLowStockThreshold(value: unknown): number {
  if (typeof value !== "number") throw new HttpError(400, "El aviso de stock bajo debe ser un número.");
  return value;
}

/** Pantalla de stock: `{ cambios: [{ id, cantidad }] }`, con al menos uno y como mucho 500. */
export function parseStockAdditions(body: unknown): { id: number; cantidad: number }[] {
  const changes = (body as { cambios?: unknown } | undefined)?.cambios;
  if (!Array.isArray(changes) || changes.length === 0 || changes.length > 500) {
    throw new HttpError(400, "cambios debe ser una lista de 1 a 500 plantas.");
  }
  return changes.map((change: unknown) => {
    const { id, cantidad } = (change ?? {}) as Record<string, unknown>;
    if (!Number.isSafeInteger(id) || (id as number) < 1) throw new HttpError(400, "Cada cambio necesita el id de la planta.");
    if (!Number.isSafeInteger(cantidad) || (cantidad as number) < 1 || (cantidad as number) > maxStock) {
      throw new HttpError(400, "cantidad debe ser un entero positivo.");
    }
    return { id: id as number, cantidad: cantidad as number };
  });
}

export function parsePetFriendly(value: unknown): boolean | null {
  if (value === null || typeof value === "boolean") return value;
  throw new HttpError(400, "El campo petFriendly debe ser true, false o null.");
}

/** El formulario manda los datos como JSON en el campo `datos` del multipart. */
export function parseFormData(value: unknown): unknown {
  try {
    return JSON.parse(value as string);
  } catch {
    throw new HttpError(400, "Datos de producto inválidos.");
  }
}

export function parsePlantEdit(body: unknown): { details: PlantDetails; removedImageIds: number[] } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Datos de producto inválidos.");
  }
  const input = body as Record<string, unknown>;
  if (Object.keys(input).some((key) => !allowedFields.includes(key))) {
    throw new HttpError(400, "La edición no admite stock, ventas ni otros campos adicionales.");
  }
  const texts = {} as Record<keyof typeof textLimits, string | null>;
  for (const [field, limit] of Object.entries(textLimits)) {
    const key = field as keyof typeof textLimits;
    const value = input[key];
    if (value !== null && typeof value !== "string") throw new HttpError(400, `El campo ${key} debe ser texto.`);
    const text = value?.trim() ?? "";
    if (text.length > limit || Buffer.byteLength(text, "utf8") > 65_535) {
      throw new HttpError(400, `El campo ${key} es demasiado largo.`);
    }
    texts[key] = text || null;
  }
  const price = input.precio;
  if (
    typeof price !== "number" ||
    !Number.isFinite(price) ||
    price < 0 ||
    price > 99_999_999.99 ||
    Math.abs(price * 100 - Math.round(price * 100)) > 0.00001
  ) {
    throw new HttpError(400, "El precio debe ser un número no negativo con hasta dos decimales.");
  }
  if (typeof input.discount !== "number") throw new HttpError(400, "El descuento debe ser un entero entre 0 y 100.");
  if (!Array.isArray(input.etiquetas)) throw new HttpError(400, "Elegí etiquetas válidas.");
  const removed = input.imagenesEliminadas;
  if (!Array.isArray(removed) || removed.some((id) => !Number.isSafeInteger(id) || id < 1)) {
    throw new HttpError(400, "La lista de imágenes a quitar es inválida.");
  }
  const details = plantDetails({
    ...texts,
    nombre: texts.nombre ?? "",
    precio: Money.fromCents(Math.round(price * 100)),
    discount: input.discount,
    etiquetas: input.etiquetas,
    // Los editores viejos no mandan estos campos: se conserva lo guardado.
    ...(input.petFriendly !== undefined && { petFriendly: parsePetFriendly(input.petFriendly) }),
    ...(input.habilitado !== undefined && { habilitado: parseEnabled(input.habilitado) }),
    ...(input.visible !== undefined && { visible: parseVisible(input.visible) }),
    ...(input.stockMinimo !== undefined && { stockMinimo: parseLowStockThreshold(input.stockMinimo) }),
  });
  return { details, removedImageIds: [...new Set(removed as number[])] };
}

export function parsePlantCreate(body: unknown): { details: PlantDetails; stock: number } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Datos de producto inválidos.");
  }
  const { stock, ...input } = body as Record<string, unknown>;
  if (typeof stock !== "number" || !Number.isInteger(stock) || stock < 0 || stock > maxStock) {
    throw new HttpError(400, "El stock inicial debe ser un entero entre 0 y 2147483647.");
  }
  const { details, removedImageIds } = parsePlantEdit(input);
  if (removedImageIds.length) throw new HttpError(400, "Un producto nuevo no tiene imágenes para quitar.");
  return { details, stock };
}
