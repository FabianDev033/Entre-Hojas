import type { RequestHandler } from "express";

export interface RateLimitOptions {
  /** Pedidos permitidos por IP dentro de cada ventana. */
  limit: number;
  windowMs: number;
  message: string;
  now?: () => number;
}

/**
 * Límite simple por IP, en memoria (ventana fija). Alcanza con una sola
 * instancia de la API; con varias, cada una cuenta por su lado. La IP sale de
 * `request.ip`, que respeta la opción "trust proxy" de Express.
 */
export function rateLimit({ limit, windowMs, message, now = Date.now }: RateLimitOptions): RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (request, response, next) => {
    const time = now();
    // Limpieza ocasional para que el mapa no crezca con IPs que ya no vuelven.
    if (hits.size > 10_000) for (const [ip, entry] of hits) if (entry.resetAt <= time) hits.delete(ip);
    const ip = request.ip ?? "desconocida";
    const entry = hits.get(ip);
    if (!entry || entry.resetAt <= time) {
      hits.set(ip, { count: 1, resetAt: time + windowMs });
      next();
      return;
    }
    if (entry.count >= limit) {
      response.setHeader("Retry-After", String(Math.ceil((entry.resetAt - time) / 1000)));
      response.status(429).json({ error: message });
      return;
    }
    entry.count++;
    next();
  };
}
