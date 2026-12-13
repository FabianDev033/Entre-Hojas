import { HttpError } from "../../../shared/http/http-error.js";
import { Money } from "../../../shared/domain/money.js";
import {
  maxAmount,
  maxStock,
  purchaseItemTypes,
  type PurchaseDraft,
  type PurchaseItemType,
  type PurchaseLine,
} from "../domain/purchase.js";

// Validación del body (frontera del sistema). Los mensajes son los que ya muestra el panel.

export function parsePurchaseDate(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value < "1000-01-01" ||
    value > "9999-12-31" ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  ) {
    throw new HttpError(400, "La fecha debe ser válida y tener formato AAAA-MM-DD.");
  }
  return value;
}

export function parsePurchaseVersion(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) {
    throw new HttpError(400, "La versión de la compra es obligatoria. Recargá la página.");
  }
  return value;
}

function text(value: unknown, name: string, max: number, required = false): string {
  if (typeof value !== "string" || value.trim().length > max || (required && !value.trim())) {
    throw new HttpError(400, `Revisá ${name} (máximo ${max} caracteres).`);
  }
  return value.trim();
}

function parseUnitPrice(value: unknown): Money {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > maxAmount.toNumber() ||
    Math.abs(value * 100 - Math.round(value * 100)) > 0.00001
  ) {
    throw new HttpError(400, "El precio unitario debe ser positivo o cero, con hasta dos decimales.");
  }
  return Money.fromCents(Math.round(value * 100));
}

function parseLine(raw: unknown): PurchaseLine {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new HttpError(400, "Ítem inválido.");
  const item = raw as Record<string, unknown>;
  if (!purchaseItemTypes.includes(item.tipo as PurchaseItemType)) {
    throw new HttpError(400, "Tipo de ítem inválido.");
  }
  const type = item.tipo as PurchaseItemType;
  const quantity = item.cantidad;
  if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > maxStock) {
    throw new HttpError(400, "Cada cantidad debe ser un entero positivo.");
  }
  const unitPrice = parseUnitPrice(item.precioUnitario);
  const plantId = item.plantaId ?? null;
  if (type === "planta") {
    if (typeof plantId !== "number" || !Number.isSafeInteger(plantId) || plantId < 1) {
      throw new HttpError(400, "Seleccioná la planta de cada ítem de tipo planta.");
    }
  } else if (plantId !== null) {
    throw new HttpError(400, "Solo los ítems de tipo planta pueden vincularse al inventario.");
  }
  return {
    // Los ítems de planta toman el nombre de la planta, así que la descripción es opcional.
    description:
      type === "planta"
        ? text(item.descripcion ?? "", "la descripción", 150)
        : text(item.descripcion, "la descripción", 150, true),
    type,
    quantity,
    unitPrice,
    plantId: plantId as number | null,
  };
}

/** Body de alta o edición. El total que mande el cliente se ignora: lo calcula el dominio. */
export function parsePurchaseRequest(value: unknown): PurchaseDraft {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new HttpError(400, "Datos de compra inválidos.");
  }
  const body = value as Record<string, unknown>;
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 100) {
    throw new HttpError(400, "Agregá entre 1 y 100 ítems a la compra.");
  }
  const lines = body.items.map(parseLine);
  return {
    date: parsePurchaseDate(body.fecha),
    supplier: text(body.proveedor, "el proveedor", 100, true),
    notes: text(body.observaciones ?? "", "el resumen", 2000),
    lines,
  };
}
