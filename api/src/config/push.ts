import type { VapidConfig } from "../modules/notifications/infrastructure/web-push-sender.js";

const keys = ["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"] as const;

/**
 * Claves VAPID para las notificaciones push (se generan con `pnpm push:keys`).
 * Sin ninguna, el push queda apagado y el resto de la API anda igual.
 * Con algunas sí y otras no, la API no arranca: es casi seguro un error de configuración.
 */
export function pushConfig(env: NodeJS.ProcessEnv = process.env): VapidConfig | null {
  const present = keys.filter((key) => env[key]);
  if (present.length === 0) return null;
  const missing = keys.filter((key) => !env[key]);
  if (missing.length > 0) throw new Error(`Faltan variables para las notificaciones push: ${missing.join(", ")}`);
  return { publicKey: env.VAPID_PUBLIC_KEY!, privateKey: env.VAPID_PRIVATE_KEY!, subject: env.VAPID_SUBJECT! };
}
