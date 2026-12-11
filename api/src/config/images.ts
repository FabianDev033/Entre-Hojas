import type { CloudflareImagesConfig } from "../modules/catalog/infrastructure/cloudflare-image-storage.js";

const cloudflareKeys = {
  accountId: "CLOUDFLARE_ACCOUNT_ID",
  apiToken: "CLOUDFLARE_IMAGES_TOKEN",
  accountHash: "CLOUDFLARE_IMAGES_HASH",
} as const;

/**
 * Elige dónde se guardan las imágenes según IMAGE_STORAGE:
 * - "local" (por defecto): carpeta uploads/, solo para desarrollo.
 * - "cloudflare": Cloudflare Images; exige las variables CLOUDFLARE_*.
 */
export function imageStorageConfig(env: NodeJS.ProcessEnv = process.env):
  | { kind: "local" }
  | { kind: "cloudflare"; config: CloudflareImagesConfig } {
  const kind = env.IMAGE_STORAGE ?? "local";
  if (kind === "local") return { kind };
  if (kind !== "cloudflare") throw new Error(`IMAGE_STORAGE inválido: "${kind}". Usá "local" o "cloudflare".`);

  const missing = Object.values(cloudflareKeys).filter((key) => !env[key]);
  if (missing.length > 0) {
    throw new Error(`Faltan variables para Cloudflare Images: ${missing.join(", ")}`);
  }
  return {
    kind,
    config: {
      accountId: env[cloudflareKeys.accountId]!,
      apiToken: env[cloudflareKeys.apiToken]!,
      accountHash: env[cloudflareKeys.accountHash]!,
      variant: env.CLOUDFLARE_IMAGES_VARIANT || "public",
    },
  };
}
