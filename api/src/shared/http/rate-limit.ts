import type { RequestHandler } from "express";
import { FixedWindowLimiter, type FixedWindowOptions } from "../infrastructure/fixed-window-limiter.js";

export interface RateLimitOptions extends FixedWindowOptions {
  message: string;
}

/** Límite de pedidos por IP. La IP sale de `request.ip`, que respeta la opción "trust proxy" de Express. */
export function rateLimit({ message, ...options }: RateLimitOptions): RequestHandler {
  const limiter = new FixedWindowLimiter(options);
  return (request, response, next) => {
    const retryAfter = limiter.hit(request.ip ?? "desconocida");
    if (retryAfter === 0) {
      next();
      return;
    }
    response.setHeader("Retry-After", String(retryAfter));
    response.status(429).json({ error: message });
  };
}
