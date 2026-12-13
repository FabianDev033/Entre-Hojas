import { HttpError } from "../../../shared/http/http-error.js";
import { parseMoney } from "../../../shared/http/money.request.js";
import type { ComboDetails } from "../domain/combo.js";

// Validación de forma del formulario de combo (frontera). Las reglas de negocio
// (unidades mínimas, plantas repetidas, cupo, fecha) las aplica el dominio.

const allowedFields = ["nombre", "descripcion", "precio", "visible", "destacado", "hasta", "cupo", "plantas", "imagenesEliminadas"];

export function parseComboForm(body: unknown): { details: ComboDetails; removedImageIds: number[] } {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Datos de combo inválidos.");
  const input = body as Record<string, unknown>;
  if (Object.keys(input).some((key) => !allowedFields.includes(key))) {
    throw new HttpError(400, "El combo no admite otros campos.");
  }
  const { nombre, descripcion, precio, visible, destacado, hasta, cupo, plantas, imagenesEliminadas = [] } = input;
  if (typeof nombre !== "string") throw new HttpError(400, "El nombre debe ser texto.");
  if (descripcion !== undefined && descripcion !== null && typeof descripcion !== "string") {
    throw new HttpError(400, "La descripción debe ser texto.");
  }
  if (typeof descripcion === "string" && Buffer.byteLength(descripcion, "utf8") > 65_535) {
    throw new HttpError(400, "La descripción es demasiado larga.");
  }
  const price = parseMoney(precio, "El precio debe ser un número con hasta dos decimales.");
  if (visible !== undefined && typeof visible !== "boolean") throw new HttpError(400, "visible debe ser verdadero o falso.");
  if (destacado !== undefined && typeof destacado !== "boolean") {
    throw new HttpError(400, "destacado debe ser verdadero o falso.");
  }
  if (hasta !== undefined && hasta !== null && typeof hasta !== "string") {
    throw new HttpError(400, "hasta debe ser una fecha AAAA-MM-DD o null.");
  }
  if (cupo !== undefined && cupo !== null && typeof cupo !== "number") {
    throw new HttpError(400, "El cupo debe ser un número o null.");
  }
  if (!Array.isArray(plantas) || plantas.length > 50) throw new HttpError(400, "Elegí las plantas del combo.");
  const items = plantas.map((plant: unknown) => {
    const { plantId, cantidad } = (plant ?? {}) as Record<string, unknown>;
    if (!Number.isSafeInteger(plantId) || (plantId as number) < 1) {
      throw new HttpError(400, "Cada planta del combo necesita su id.");
    }
    if (typeof cantidad !== "number") throw new HttpError(400, "La cantidad de cada planta debe ser un número.");
    return { plantId: plantId as number, quantity: cantidad };
  });
  if (!Array.isArray(imagenesEliminadas) || imagenesEliminadas.some((id) => !Number.isSafeInteger(id) || id < 1)) {
    throw new HttpError(400, "La lista de imágenes a quitar es inválida.");
  }
  return {
    details: {
      name: nombre,
      description: (descripcion as string | null | undefined) ?? null,
      price,
      visible: visible ?? true,
      featured: destacado ?? false,
      endsOn: (hasta as string | null | undefined) || null,
      combosLeft: (cupo as number | null | undefined) ?? null,
      items,
    },
    removedImageIds: [...new Set(imagenesEliminadas as number[])],
  };
}
