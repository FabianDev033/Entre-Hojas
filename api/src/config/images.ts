import type { R2Config } from "../modules/catalog/infrastructure/r2-image-storage.js";

type ImageStorageConfig = { kind: "local" } | { kind: "r2"; config: R2Config };

const requireAll = <const K extends string>(env: NodeJS.ProcessEnv, label: string, keys: readonly K[]) => {
  const missing = keys.filter((key) => !env[key]);
  if (missing.length > 0) throw new Error(`Faltan variables para ${label}: ${missing.join(", ")}`);
  return Object.fromEntries(keys.map((key) => [key, env[key]!])) as Record<K, string>;
};

/**
 * Elige dónde se guardan las imágenes según IMAGE_STORAGE:
 * - "local" (por defecto): carpeta uploads/, solo para desarrollo.
 * - "r2": bucket de Cloudflare R2; exige CLOUDFLARE_ACCOUNT_ID y las variables R2_*.
 * Si algún día hace falta redimensionar en el servidor (Cloudflare Images), es otro
 * adaptador de ImageStorage: hubo uno hasta 2026-12, está en el historial de git.
 */
export function imageStorageConfig(env: NodeJS.ProcessEnv = process.env): ImageStorageConfig {
  const kind = env.IMAGE_STORAGE ?? "local";
  switch (kind) {
    case "local":
      return { kind };
    case "r2": {
      const vars = requireAll(env, "Cloudflare R2", [
        "CLOUDFLARE_ACCOUNT_ID",
        "R2_ACCESS_KEY_ID",
        "R2_SECRET_ACCESS_KEY",
        "R2_BUCKET",
        "R2_PUBLIC_URL",
      ]);
      return {
        kind,
        config: {
          accountId: vars.CLOUDFLARE_ACCOUNT_ID,
          accessKeyId: vars.R2_ACCESS_KEY_ID,
          secretAccessKey: vars.R2_SECRET_ACCESS_KEY,
          bucket: vars.R2_BUCKET,
          publicUrl: vars.R2_PUBLIC_URL,
        },
      };
    }
    default:
      throw new Error(`IMAGE_STORAGE inválido: "${kind}". Usá "local" o "r2".`);
  }
}
