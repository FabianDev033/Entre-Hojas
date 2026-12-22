import express from "express";
import cors from "cors";
import { createRoutes } from "./routes/index.js";
import type { Container } from "./main/container.js";
import { errorHandler } from "./shared/http/error-handler.js";
import { uploadsDirectory } from "./config/uploads.js";
import { sameOriginWrites } from "./shared/http/same-origin-writes.js";
import { sessionCookieSameSite } from "./modules/auth/http/session-cookie.js";

const clientOrigin = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";
// Valida la variable al arrancar en vez de en el primer login.
sessionCookieSameSite();

/**
 * La API corre detrás de proxies (Vercel reenvía /api y Railway agrega el suyo):
 * sin esto, `request.ip` sería la IP del proxy para todos los clientes y el
 * límite del checkout los juntaría a todos. Por defecto se toma la IP original
 * de X-Forwarded-For; TRUST_PROXY acepta lo mismo que la opción de Express
 * (un número de saltos, "false", o IPs/subredes).
 */
function trustProxy(value = process.env.TRUST_PROXY ?? "true"): boolean | number | string {
  if (/^\d+$/.test(value)) return Number(value);
  if (value === "true" || value === "false") return value === "true";
  return value;
}

/**
 * Arma la app de Express con los casos de uso que recibe. `server.ts` le pasa el
 * container real; los tests de HTTP le pueden pasar stubs sin tocar la base.
 */
export function createApp(deps: Container) {
  const app = express();
  app.set("trust proxy", trustProxy());
  app.use(cors({ origin: clientOrigin, credentials: true }));
  app.use(sameOriginWrites(clientOrigin));
  app.use(express.json());
  app.use("/uploads", express.static(uploadsDirectory, { dotfiles: "deny", index: false }));
  app.get("/health", (_request, response) => response.json({ status: "ok" }));
  app.use("/api", createRoutes(deps));
  app.use(errorHandler);
  return app;
}
