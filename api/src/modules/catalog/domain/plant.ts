import { DomainError } from "../../../shared/domain/domain-error.js";
import type { Money } from "../../../shared/domain/money.js";
import { maxStock } from "../../../shared/domain/limits.js";

export const plantLabels = ["promo", "oferta", "ultimo", "top", "nuevo", "volvio", "elegido", "limitada", "regalo"] as const;
export type PlantLabel = (typeof plantLabels)[number];

/**
 * Etiquetas que pone el sistema: "oferta" sale sola cuando la planta tiene
 * descuento, oferta por cantidad o está en un combo disponible. "promo" era la
 * misma idea con otro nombre y ya no se usa. Ninguna se guarda desde el panel.
 */
export const automaticLabels: readonly PlantLabel[] = ["oferta", "promo"];
export const dealLabel: PlantLabel = "oferta";
const isManualLabel = (label: string) => !automaticLabels.includes(label as PlantLabel);

/** Lo que hace que una planta esté "en oferta" para la tienda. */
export interface PlantDeal {
  discount: number;
  hasQuantityOffer: boolean;
  inCombo: boolean;
}

export const hasDeal = (deal: PlantDeal): boolean => deal.discount > 0 || deal.hasQuantityOffer || deal.inCombo;

/** Etiquetas elegidas a mano, sin las automáticas que hayan quedado guardadas de antes. */
export function manualLabels(stored: { etiqueta: string | null; etiquetas: string[] }): {
  etiqueta: string | null;
  etiquetas: string[];
} {
  const etiquetas = stored.etiquetas.filter(isManualLabel);
  const etiqueta = stored.etiqueta !== null && etiquetas.includes(stored.etiqueta) ? stored.etiqueta : (etiquetas[0] ?? null);
  return { etiqueta, etiquetas };
}

/** Etiquetas de la tienda: las manuales más "oferta" si corresponde, que pasa a ser la visible. */
export function storeLabels(
  stored: { etiqueta: string | null; etiquetas: string[] },
  deal: PlantDeal,
): { etiqueta: string | null; etiquetas: string[] } {
  const manual = manualLabels(stored);
  if (!hasDeal(deal)) return manual;
  return { etiqueta: dealLabel, etiquetas: [dealLabel, ...manual.etiquetas] };
}

/** Atributos que el panel elige de una lista fija. */
export const attributeOptions = {
  tamano: ["Pequeño", "Mediano", "Grande"],
  iluminacion: ["Poca", "Media", "Mucha"],
  resistencia: ["Poca", "Media", "Mucha"],
  cuidado: ["Fácil", "Medio", "Difícil"],
} as const;
type Attribute = keyof typeof attributeOptions;

/** Stock bajo: quedan `threshold` unidades o menos. Un umbral 0 apaga el aviso de esa planta. */
export const isLowStock = (stock: number, threshold: number): boolean => threshold > 0 && stock <= threshold;

/**
 * Si una venta de `sold` unidades fue la que dejó la planta con stock bajo.
 * Solo avisa al cruzar el umbral: si ya estaba baja antes de la venta, no repite.
 */
export const crossedLowStock = (stockAfter: number, sold: number, threshold: number): boolean =>
  isLowStock(stockAfter, threshold) && !isLowStock(stockAfter + sold, threshold);

/** Ficha editable de una planta. El stock y las ventas no se editan desde acá. */
export interface PlantDetails {
  nombre: string;
  familia: string | null;
  precio: Money;
  discount: number;
  /** Etiqueta visible en la tarjeta; tiene que estar entre `etiquetas`. */
  etiqueta: PlantLabel | null;
  etiquetas: PlantLabel[];
  origen: string | null;
  tipo: string | null;
  iluminacion: string | null;
  resistencia: string | null;
  tamano: string | null;
  cuidado: string | null;
  descripcion: string | null;
  /** undefined = no informado (editores viejos): se conserva lo guardado. */
  petFriendly?: boolean | null;
  habilitado?: boolean;
  /** undefined = no informado: se conserva lo guardado. */
  visible?: boolean;
  /** Umbral de stock bajo (0 = sin aviso). undefined = no informado: se conserva lo guardado. */
  stockMinimo?: number;
}

export const catalogErrors = {
  plantNotFound: () => new DomainError("not_found", "plant_not_found", "No se encontró la planta."),
  familyNotFound: () =>
    new DomainError("not_found", "family_not_found", "Ninguna planta tiene esa familia. Revisá el nombre."),
  nameRequired: () => new DomainError("invalid", "plant_name_required", "Ingresá el nombre del producto."),
  invalidOption: (attribute: Attribute) =>
    new DomainError(
      "invalid",
      "plant_invalid_option",
      `Elegí una opción válida para ${attribute}: ${attributeOptions[attribute].join(", ")}.`,
    ),
  invalidLabel: () => new DomainError("invalid", "plant_invalid_label", "Elegí una etiqueta válida."),
  invalidLabels: () => new DomainError("invalid", "plant_invalid_labels", "Elegí etiquetas válidas."),
  visibleLabelNotAssigned: () =>
    new DomainError(
      "invalid",
      "plant_visible_label",
      "La etiqueta visible debe ser una de las etiquetas asignadas.",
    ),
  invalidDiscount: () =>
    new DomainError("invalid", "plant_invalid_discount", "El descuento debe ser un entero entre 0 y 100."),
  foreignImage: () =>
    new DomainError(
      "invalid",
      "plant_foreign_image",
      "Una imagen a quitar ya no pertenece a esta planta. Recargá la página.",
    ),
  invalidImage: () =>
    new DomainError(
      "invalid",
      "plant_invalid_image",
      "Una de las imágenes no es un archivo JPG, PNG o WebP válido.",
    ),
  invalidLowStockThreshold: () =>
    new DomainError(
      "invalid",
      "plant_invalid_low_stock",
      "El aviso de stock bajo debe ser un número entero de 0 en adelante.",
    ),
  stockOverflow: () => new DomainError("invalid", "plant_stock_overflow", "El stock supera el máximo permitido."),
};

const isLabel = (value: unknown): value is PlantLabel =>
  typeof value === "string" && plantLabels.includes(value as PlantLabel);

/** Normaliza mayúsculas y tildes ("facil" → "Fácil") o rechaza lo que no está en la lista. */
function attribute(name: Attribute, value: string | null): string | null {
  if (value === null) return null;
  const selected = attributeOptions[name].find(
    (option) => option.localeCompare(value, "es", { sensitivity: "base" }) === 0,
  );
  if (!selected) throw catalogErrors.invalidOption(name);
  return selected;
}

/**
 * Arma una ficha válida. Reglas: nombre obligatorio, atributos de la lista,
 * etiquetas conocidas y sin repetir, la visible tiene que estar asignada (o no
 * haber ninguna) y el umbral de stock bajo es un entero >= 0. Las etiquetas
 * automáticas que lleguen ("oferta", "promo") se descartan: las pone la tienda.
 */
export function plantDetails(
  input: Omit<PlantDetails, "etiqueta" | "etiquetas"> & { etiqueta: string | null; etiquetas: unknown[] },
): PlantDetails {
  if (!input.nombre.trim()) throw catalogErrors.nameRequired();
  if (input.etiqueta !== null && !isLabel(input.etiqueta)) throw catalogErrors.invalidLabel();
  if (!input.etiquetas.every(isLabel)) throw catalogErrors.invalidLabels();
  const assigned = [...new Set(input.etiquetas)];
  if (assigned.length ? input.etiqueta === null || !assigned.includes(input.etiqueta) : input.etiqueta !== null) {
    throw catalogErrors.visibleLabelNotAssigned();
  }
  const { etiqueta, etiquetas } = manualLabels({ etiqueta: input.etiqueta, etiquetas: assigned }) as {
    etiqueta: PlantLabel | null;
    etiquetas: PlantLabel[];
  };
  if (!Number.isInteger(input.discount) || input.discount < 0 || input.discount > 100) {
    throw catalogErrors.invalidDiscount();
  }
  if (
    input.stockMinimo !== undefined &&
    (!Number.isInteger(input.stockMinimo) || input.stockMinimo < 0 || input.stockMinimo > maxStock)
  ) {
    throw catalogErrors.invalidLowStockThreshold();
  }
  return {
    ...input,
    etiqueta,
    etiquetas,
    tamano: attribute("tamano", input.tamano),
    iluminacion: attribute("iluminacion", input.iluminacion),
    resistencia: attribute("resistencia", input.resistencia),
    cuidado: attribute("cuidado", input.cuidado),
  };
}

/** Stock después de sumar unidades a mano desde el panel. */
export function increaseStock(current: number, amount: number): number {
  const stock = current + amount;
  if (stock > maxStock) throw catalogErrors.stockOverflow();
  return stock;
}

export type ImageFormat = "jpg" | "png" | "webp";

/**
 * Tipos de imagen de una planta (columna imagenes.tipo). La miniatura es la de
 * la tarjeta de la tienda; la galería son las fotos que se ven en la ficha.
 */
export const imageKinds = { thumbnail: "icon", gallery: "detail" } as const;
export type ImageKind = (typeof imageKinds)[keyof typeof imageKinds];

const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];

/**
 * Formato real de una imagen subida, mirando los primeros bytes y no solo el
 * tipo que declara el navegador.
 */
export function detectImageFormat(bytes: Uint8Array, declaredType: string): ImageFormat {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  if (declaredType === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (declaredType === "image/png" && pngSignature.every((byte, index) => bytes[index] === byte)) return "png";
  if (declaredType === "image/webp" && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  throw catalogErrors.invalidImage();
}
