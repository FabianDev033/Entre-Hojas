import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ImageFormat } from "../domain/plant.js";
import type { ImageStorage } from "../application/plant-commands.js";

const ownUrl = /^\/uploads\/[a-f0-9-]{36}\.(jpg|png|webp)$/;

/**
 * Guarda las imágenes en una carpeta local que Express sirve en /uploads.
 * Sirve para desarrollo: en el deploy el disco no persiste, por eso ahí se
 * usa R2 o Cloudflare Images (IMAGE_STORAGE=r2 o cloudflare).
 */
export class LocalImageStorage implements ImageStorage {
  constructor(private readonly directory: string) {}

  async save(bytes: Uint8Array, format: ImageFormat): Promise<string> {
    const name = `${randomUUID()}.${format}`;
    await mkdir(this.directory, { recursive: true });
    await writeFile(join(this.directory, name), bytes, { flag: "wx" });
    return `/uploads/${name}`;
  }

  async remove(url: string): Promise<void> {
    if (!ownUrl.test(url)) return;
    try {
      await unlink(join(this.directory, url.slice("/uploads/".length)));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.error("No se pudo quitar una imagen:", error);
    }
  }
}
