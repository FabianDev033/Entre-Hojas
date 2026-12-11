import { randomUUID } from "node:crypto";
import { AwsClient } from "aws4fetch";
import type { ImageFormat } from "../domain/plant.js";
import type { ImageStorage } from "../application/plant-commands.js";

export interface R2Config {
  /** Account ID de Cloudflare: arma el endpoint S3 de R2. */
  accountId: string;
  /** Credenciales de un API token de R2 con permiso de lectura y escritura de objetos. */
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  /** Url pública del bucket (r2.dev o dominio propio), sin "/" al final. */
  publicUrl: string;
}

type Fetch = (request: Request) => Promise<Response>;

const mimeTypes: Record<ImageFormat, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };
const folder = "plantas";
const ownKey = new RegExp(`^${folder}/[a-f0-9-]{36}\\.(jpg|png|webp)$`);

/**
 * Guarda las imágenes en un bucket de Cloudflare R2 por su API compatible con
 * S3. En la base queda la url pública del objeto, que el cliente ya muestra
 * tal cual. R2 sirve el archivo como se subió: no lo redimensiona.
 */
export class R2ImageStorage implements ImageStorage {
  private readonly client: AwsClient;
  private readonly endpoint: string;
  private readonly publicPrefix: string;

  constructor(
    config: R2Config,
    private readonly fetch: Fetch = (request) => globalThis.fetch(request),
  ) {
    this.client = new AwsClient({
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
      service: "s3",
      region: "auto",
    });
    this.endpoint = `https://${config.accountId}.r2.cloudflarestorage.com/${encodeURIComponent(config.bucket)}`;
    this.publicPrefix = `${config.publicUrl.replace(/\/+$/, "")}/`;
  }

  async save(bytes: Uint8Array, format: ImageFormat): Promise<string> {
    const key = `${folder}/${randomUUID()}.${format}`;
    const request = await this.client.sign(`${this.endpoint}/${key}`, {
      method: "PUT",
      body: new Uint8Array(bytes),
      headers: {
        "Content-Type": mimeTypes[format],
        // El nombre es único y nunca se reescribe: se puede cachear para siempre.
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
    const response = await this.fetch(request);
    if (!response.ok) {
      const detail = (await response.text().catch(() => "")).slice(0, 300);
      throw new Error(`R2 rechazó la subida (HTTP ${response.status}) ${detail}`.trim());
    }
    return `${this.publicPrefix}${key}`;
  }

  async remove(url: string): Promise<void> {
    if (!url.startsWith(this.publicPrefix)) return;
    const key = url.slice(this.publicPrefix.length);
    if (!ownKey.test(key)) return;
    try {
      const response = await this.fetch(await this.client.sign(`${this.endpoint}/${key}`, { method: "DELETE" }));
      // R2 responde 204 aunque el objeto ya no exista.
      if (!response.ok) console.error(`No se pudo quitar una imagen de R2 (HTTP ${response.status}):`, url);
    } catch (error) {
      console.error("No se pudo quitar una imagen de R2:", error);
    }
  }
}
