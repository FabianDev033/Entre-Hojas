// Lectura del CSV de importación de plantas (frontera de entrada, como el
// request HTTP). Convierte cada fila en una ficha validada por el dominio.
import { Money } from "../../../shared/domain/money.js";
import { DomainError } from "../../../shared/domain/domain-error.js";
import { maxStock } from "../../../shared/domain/limits.js";
import { plantDetails, type PlantDetails } from "../domain/plant.js";

export const plantCsvColumns = [
  "nombre", "familia", "precio", "stock", "descuento", "etiquetas", "etiqueta", "origen", "tipo",
  "iluminacion", "resistencia", "tamano", "cuidado", "pet_friendly", "habilitado", "visible", "descripcion", "imagenes",
] as const;
const required = ["nombre", "precio", "stock"] as const;

export interface PlantImportRow {
  /** Número de línea en el archivo, para los mensajes de error. */
  line: number;
  details: PlantDetails;
  stock: number;
  /** Rutas de las fotos tal como vienen en el CSV (relativas al archivo). */
  images: string[];
}

export class CsvRowError extends Error {
  constructor(
    readonly line: number,
    message: string,
  ) {
    super(`Línea ${line}: ${message}`);
  }
}

/**
 * CSV estándar (RFC 4180): comillas dobles para campos con separador o saltos
 * de línea. El separador se detecta en el encabezado: Excel en español usa ";".
 */
export function parseCsv(text: string): { rows: string[][]; lines: number[] } {
  const content = text.replace(/^\uFEFF/, "");
  const header = content.slice(0, content.search(/\r?\n|$/));
  const separator = header.split(";").length > header.split(",").length ? ";" : ",";
  const rows: string[][] = [];
  const lines: number[] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let line = 1;
  let rowLine = 1;
  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    if (quoted) {
      if (char === '"' && content[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        if (char === "\n") line++;
        field += char;
      }
    } else if (char === '"' && field === "") {
      quoted = true;
    } else if (char === separator) {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && content[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((value) => value.trim() !== "")) {
        rows.push(row);
        lines.push(rowLine);
      }
      row = [];
      field = "";
      line++;
      rowLine = line;
    } else {
      field += char;
    }
  }
  row.push(field);
  if (row.some((value) => value.trim() !== "")) {
    rows.push(row);
    lines.push(rowLine);
  }
  return { rows, lines };
}

const normalizeHeader = (value: string) =>
  value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\s-]+/g, "_");

/** "7000", "7000.5" o "7000,50". Rechaza "7.000" para no confundir miles con decimales. */
function parsePrice(value: string): Money {
  const match = value.trim().replace(/^\$\s*/, "").match(/^(\d+)(?:[.,](\d{1,2}))?$/);
  if (!match) throw new Error(`precio inválido "${value}" (usá 7000 o 7000,50, sin separador de miles)`);
  return Money.fromCents(Number(match[1]) * 100 + Number((match[2] ?? "0").padEnd(2, "0")));
}

function parseInteger(value: string, field: string, max: number): number {
  const text = value.trim();
  if (!/^\d+$/.test(text) || Number(text) > max) throw new Error(`${field} inválido "${value}"`);
  return Number(text);
}

function parseYesNo(value: string, field: string): boolean | null {
  const text = normalizeHeader(value);
  if (text === "") return null;
  if (["si", "s", "true", "1", "x"].includes(text)) return true;
  if (["no", "n", "false", "0"].includes(text)) return false;
  throw new Error(`${field} tiene que ser "sí" o "no"`);
}

const list = (value: string) =>
  value
    .split("|")
    .map((item) => item.trim())
    .filter(Boolean);

/** Valida el archivo entero: devuelve las filas o todos los errores juntos. */
export function readPlantCsv(text: string): { rows: PlantImportRow[]; errors: CsvRowError[] } {
  const { rows, lines } = parseCsv(text);
  if (rows.length === 0) return { rows: [], errors: [new CsvRowError(1, "el archivo está vacío")] };

  const header = rows[0].map(normalizeHeader);
  const unknown = header.filter((name) => name && !plantCsvColumns.includes(name as never));
  const missing = required.filter((name) => !header.includes(name));
  if (unknown.length || missing.length) {
    const problems = [
      missing.length ? `faltan columnas: ${missing.join(", ")}` : "",
      unknown.length ? `columnas desconocidas: ${unknown.join(", ")}` : "",
    ];
    return { rows: [], errors: [new CsvRowError(lines[0], problems.filter(Boolean).join("; "))] };
  }

  const result: PlantImportRow[] = [];
  const errors: CsvRowError[] = [];
  for (const [index, values] of rows.slice(1).entries()) {
    const line = lines[index + 1];
    const cell = (name: (typeof plantCsvColumns)[number]) => {
      const column = header.indexOf(name);
      return column === -1 ? "" : (values[column] ?? "").trim();
    };
    const text = (name: (typeof plantCsvColumns)[number]) => cell(name) || null;
    try {
      const etiquetas = list(cell("etiquetas").toLowerCase());
      const details = plantDetails({
        nombre: cell("nombre"),
        familia: text("familia"),
        precio: parsePrice(cell("precio")),
        discount: cell("descuento") ? parseInteger(cell("descuento"), "descuento", 100) : 0,
        etiquetas,
        // Sin etiqueta visible explícita, se muestra la primera.
        etiqueta: cell("etiqueta").toLowerCase() || etiquetas[0] || null,
        origen: text("origen"),
        tipo: text("tipo"),
        iluminacion: text("iluminacion"),
        resistencia: text("resistencia"),
        tamano: text("tamano"),
        cuidado: text("cuidado"),
        descripcion: text("descripcion"),
        petFriendly: parseYesNo(cell("pet_friendly"), "pet_friendly"),
        habilitado: parseYesNo(cell("habilitado"), "habilitado") ?? true,
        visible: parseYesNo(cell("visible"), "visible") ?? true,
      });
      result.push({ line, details, stock: parseInteger(cell("stock"), "stock", maxStock), images: list(cell("imagenes")) });
    } catch (error) {
      const message = error instanceof DomainError || error instanceof Error ? error.message : String(error);
      errors.push(new CsvRowError(line, message));
    }
  }
  return { rows: result, errors };
}
