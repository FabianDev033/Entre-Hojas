// Carga plantas de golpe desde un CSV (exportado de Google Sheets o Excel).
//
//   pnpm import-plants -- plantas.csv            valida y carga
//   pnpm import-plants -- plantas.csv --dry-run  solo valida, no escribe nada
//   --env-file .env.import                       toma la conexión de otro archivo
//   (en la imagen de producción: node dist/scripts/import-plants.js ...)
//
// Cada fila pasa por CreatePlant, igual que el alta desde el panel: mismas
// validaciones, y las fotos van al storage configurado (IMAGE_STORAGE).
// Las plantas que ya existen (misma familia y nombre) se saltean, así que se
// puede correr de nuevo después de corregir errores.
import { config } from "dotenv";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, resolve } from "node:path";
import { CsvRowError, readPlantCsv, type PlantImportRow } from "../modules/catalog/cli/plant-csv.js";
import type { UploadedImage } from "../modules/catalog/application/plant-commands.js";
import { detectImageFormat } from "../modules/catalog/domain/plant.js";

const mimeTypes: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
const maxImageBytes = 5 * 1024 * 1024;

const args = process.argv.slice(2).filter((arg) => arg !== "--");
const dryRun = args.includes("--dry-run");
const envFileIndex = args.indexOf("--env-file");
const envFile = envFileIndex === -1 ? undefined : args[envFileIndex + 1];
const file = args.find((arg, index) => !arg.startsWith("--") && (envFileIndex === -1 || index !== envFileIndex + 1));

// La conexión y el storage se leen al importar el container: primero el .env.
config({ path: envFile ?? ".env", quiet: true });
const { default: pool } = await import("../config/database.js");
const { container } = await import("../main/container.js");

const key = (familia: string | null, nombre: string) =>
  `${(familia ?? "").trim().toLocaleLowerCase("es")}|${nombre.trim().toLocaleLowerCase("es")}`;

async function loadImages(row: PlantImportRow, baseDir: string): Promise<UploadedImage[]> {
  const images: UploadedImage[] = [];
  for (const path of row.images) {
    const absolute = resolve(baseDir, path);
    const type = mimeTypes[extname(absolute).toLowerCase()];
    if (!type) throw new Error(`la foto "${path}" tiene que ser JPG, PNG o WebP`);
    const info = await stat(absolute).catch(() => null);
    if (!info?.isFile()) throw new Error(`no se encontró la foto "${path}"`);
    if (info.size > maxImageBytes) throw new Error(`la foto "${path}" pesa más de 5 MB; achicala antes de importarla`);
    const bytes = new Uint8Array(await readFile(absolute));
    detectImageFormat(bytes, type);
    images.push({ bytes, type });
  }
  return images;
}

let created = 0;

async function main() {
  if (!file) {
    console.error("Uso: pnpm import-plants -- <archivo.csv> [--dry-run]");
    process.exitCode = 1;
    return;
  }
  const csvPath = resolve(file);
  const content = await readFile(csvPath, "utf8").catch(() => null);
  if (content === null) {
    console.error(`No se encontró el archivo ${csvPath}. No se cargó nada.`);
    process.exitCode = 1;
    return;
  }
  const baseDir = dirname(csvPath);
  const { rows, errors } = readPlantCsv(content);

  // Las fotos se revisan antes de escribir nada, así un error no deja la carga a medias.
  const prepared: { row: PlantImportRow; images: UploadedImage[] }[] = [];
  for (const row of rows) {
    try {
      prepared.push({ row, images: await loadImages(row, baseDir) });
    } catch (error) {
      errors.push(new CsvRowError(row.line, (error as Error).message));
    }
  }
  if (errors.length > 0) {
    errors.sort((a, b) => a.line - b.line);
    console.error(`El archivo tiene ${errors.length} error(es); no se cargó nada:`);
    for (const error of errors) console.error(`  - ${error.message}`);
    process.exitCode = 1;
    return;
  }

  const existing = new Set((await container.catalogQueries.inventory()).map((plant) => key(plant.categoria, plant.nombre)));
  const seen = new Set<string>();
  let skipped = 0;
  for (const { row, images } of prepared) {
    const id = key(row.details.familia, row.details.nombre);
    const label = `${row.details.familia ?? ""} ${row.details.nombre}`.trim();
    if (existing.has(id) || seen.has(id)) {
      console.log(`= ${label}: ya existe, se saltea`);
      skipped++;
      continue;
    }
    seen.add(id);
    if (dryRun) {
      console.log(`+ ${label}: ok (${images.length} foto/s)`);
      created++;
      continue;
    }
    await container.createPlant.execute(row.details, row.stock, { gallery: images, thumbnail: null });
    console.log(`+ ${label}: creada (${images.length} foto/s)`);
    created++;
  }
  console.log(
    dryRun
      ? `Simulación: se crearían ${created} planta(s) y se saltearían ${skipped}. No se escribió nada.`
      : `Listo: ${created} planta(s) creadas, ${skipped} salteadas.`,
  );
}

try {
  await main();
} catch (error) {
  console.error("La importación se cortó:", error instanceof Error ? error.message : error);
  console.error(
    created > 0 && !dryRun
      ? `Ya se habían creado ${created} planta(s); corregí y volvé a correrlo (esas se saltean).`
      : "No se cargó ninguna planta.",
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
