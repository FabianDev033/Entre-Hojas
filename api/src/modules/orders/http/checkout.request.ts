import { HttpError } from "../../../shared/http/http-error.js";
import { isTrackingCode, paymentMethods, type PaymentMethod } from "../domain/order.js";
import type { PlaceOrderInput } from "../application/place-order.js";

/** Largos de las columnas `clientes.nombre` y `ordenes.detalle_ubicacion`. */
const maxNameLength = 100;
const maxLocationDetailsLength = 255;

const isCoordinate = (value: unknown, limit: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= -limit && value <= limit;

/** Con código de área son 10 dígitos o más; 15 es el máximo internacional y 50 lo que entra en la columna. */
const isPhone = (value: string): boolean => {
  const digits = value.replace(/\D/g, "").length;
  return value.length <= 50 && digits >= 10 && digits <= 15;
};

/** Valida el body del checkout (frontera del sistema) y lo pasa al formato del caso de uso. */
export function parseCheckoutRequest(body: unknown): PlaceOrderInput {
  const { items, combos = [], customer, paymentMethod, trackingCode } = (body ?? {}) as Record<string, unknown>;
  if (!Array.isArray(items) || !Array.isArray(combos) || items.length + combos.length === 0) {
    throw new HttpError(400, "items must be a non-empty array.");
  }
  if (items.length > 100 || combos.length > 100) throw new HttpError(400, "Too many items.");
  if (!customer || typeof customer !== "object") {
    throw new HttpError(400, "customer is required.");
  }
  const contact = customer as Record<string, unknown>;
  if (
    typeof contact.nombre !== "string" ||
    !contact.nombre.trim() ||
    typeof contact.direccion !== "string" ||
    !contact.direccion.trim()
  ) {
    throw new HttpError(400, "customer nombre and direccion are required.");
  }
  if (contact.nombre.trim().length > maxNameLength) {
    throw new HttpError(400, `El nombre puede tener hasta ${maxNameLength} caracteres.`);
  }
  // Sin teléfono no hay forma de coordinar la entrega. El mensaje lo ve el cliente en el checkout.
  if (typeof contact.telefono !== "string" || !isPhone(contact.telefono.trim())) {
    throw new HttpError(400, "Ingresá tu WhatsApp con código de área.");
  }
  if (contact.detalleUbicacion !== undefined && typeof contact.detalleUbicacion !== "string") {
    throw new HttpError(400, "customer detalleUbicacion must be a string.");
  }
  if ((contact.detalleUbicacion?.trim().length ?? 0) > maxLocationDetailsLength) {
    throw new HttpError(400, `El detalle de la ubicación puede tener hasta ${maxLocationDetailsLength} caracteres.`);
  }
  // Las coordenadas son opcionales (dirección escrita a mano, sin pin), pero van las dos juntas.
  const hasCoordinates = contact.latitude != null || contact.longitude != null;
  if (hasCoordinates && (!isCoordinate(contact.latitude, 90) || !isCoordinate(contact.longitude, 180))) {
    throw new HttpError(400, "customer latitude and longitude must be valid coordinates.");
  }
  if (contact.direccion.trim().length > 300) {
    throw new HttpError(400, "customer direccion is too long.");
  }
  if (typeof paymentMethod !== "string" || !paymentMethods.includes(paymentMethod as PaymentMethod)) {
    throw new HttpError(400, "paymentMethod is invalid.");
  }
  // Opcional: una pestaña abierta desde antes de este cambio no lo manda.
  if (trackingCode !== undefined && !isTrackingCode(trackingCode)) {
    throw new HttpError(400, "trackingCode is invalid.");
  }
  const parsedItems = items.map((item) => {
    if (!item || typeof item !== "object") {
      throw new HttpError(400, "Each item must be an object.");
    }
    const value = item as Record<string, unknown>;
    if (
      !Number.isInteger(value.plantId) ||
      (value.plantId as number) < 1 ||
      !Number.isInteger(value.quantity) ||
      (value.quantity as number) < 1
    ) {
      throw new HttpError(400, "Each item requires a positive integer plantId and quantity.");
    }
    return { plantId: value.plantId as number, quantity: value.quantity as number };
  });
  const parsedCombos = combos.map((combo: unknown) => {
    const value = (combo ?? {}) as Record<string, unknown>;
    if (
      !Number.isSafeInteger(value.comboId) ||
      (value.comboId as number) < 1 ||
      !Number.isSafeInteger(value.quantity) ||
      (value.quantity as number) < 1 ||
      (value.quantity as number) > 1000
    ) {
      throw new HttpError(400, "Each combo requires a positive integer comboId and quantity.");
    }
    return { comboId: value.comboId as number, quantity: value.quantity as number };
  });
  return {
    items: parsedItems,
    combos: parsedCombos,
    customer: {
      nombre: contact.nombre.trim(),
      direccion: contact.direccion.trim(),
      telefono: contact.telefono.trim(),
      detalleUbicacion: contact.detalleUbicacion?.trim() || undefined,
      latitude: hasCoordinates ? (contact.latitude as number) : undefined,
      longitude: hasCoordinates ? (contact.longitude as number) : undefined,
    },
    paymentMethod: paymentMethod as PaymentMethod,
    trackingCode,
  };
}
