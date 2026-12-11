import type { ImageFormat } from "../domain/plant.js";
import type { ImageStorage } from "../application/plant-commands.js";

export interface CloudflareImagesConfig {
  /** Account ID de Cloudflare (se usa en la API de subida y borrado). */
  accountId: string;
  /** Token con permiso "Images: Edit". */
  apiToken: string;
  /** Account hash de Images (aparece en las urls de imagedelivery.net). */
  accountHash: string;
  /** Variante con la que se sirven las imágenes, por ejemplo "public". */
  variant: string;
}

type Fetch = typeof globalThis.fetch;

const mimeTypes: Record<ImageFormat, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

interface CloudflareResponse {
  success: boolean;
  errors?: { code: number; message: string }[];
  result?: { id: string };
}

/**
 * Guarda las imágenes en Cloudflare Images. En la base queda la url de entrega
 * completa (https://imagedelivery.net/<hash>/<id>/<variante>), que el cliente
 * ya muestra tal cual.
 */
export class CloudflareImageStorage implements ImageStorage {
  private readonly deliveryPrefix: string;

  constructor(
    private readonly config: CloudflareImagesConfig,
    private readonly fetch: Fetch = globalThis.fetch,
  ) {
    this.deliveryPrefix = `https://imagedelivery.net/${config.accountHash}/`;
  }

  async save(bytes: Uint8Array, format: ImageFormat): Promise<string> {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(bytes)], { type: mimeTypes[format] }), `imagen.${format}`);

    const response = await this.fetch(this.apiUrl(), {
      method: "POST",
      headers: { Authorization: `Bearer ${this.config.apiToken}` },
      body: form,
    });
    const body = (await response.json().catch(() => null)) as CloudflareResponse | null;
    if (!response.ok || !body?.success || !body.result?.id) {
      const detail = body?.errors?.map((error) => `${error.code} ${error.message}`).join("; ") ?? "";
      throw new Error(`Cloudflare Images rechazó la subida (HTTP ${response.status}) ${detail}`.trim());
    }
    return `${this.deliveryPrefix}${body.result.id}/${this.config.variant}`;
  }

  async remove(url: string): Promise<void> {
    const id = this.imageId(url);
    if (!id) return;
    try {
      const response = await this.fetch(this.apiUrl(id), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${this.config.apiToken}` },
      });
      // 404: ya no existe, que es lo que queríamos.
      if (!response.ok && response.status !== 404) {
        console.error(`No se pudo quitar una imagen de Cloudflare (HTTP ${response.status}):`, url);
      }
    } catch (error) {
      console.error("No se pudo quitar una imagen de Cloudflare:", error);
    }
  }

  /** Id de la imagen si la url es de esta cuenta; null si no es nuestra. */
  private imageId(url: string): string | null {
    if (!url.startsWith(this.deliveryPrefix)) return null;
    const [id] = url.slice(this.deliveryPrefix.length).split("/");
    return id && /^[\w-]+$/.test(id) ? id : null;
  }

  private apiUrl(id?: string) {
    const base = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(this.config.accountId)}/images/v1`;
    return id ? `${base}/${encodeURIComponent(id)}` : base;
  }
}
