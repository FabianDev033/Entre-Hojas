import { Router, type RequestHandler } from "express";
import { DomainError } from "../../../shared/domain/domain-error.js";
import { asyncHandler } from "../../../shared/http/async-handler.js";
import { clientIp } from "../../../shared/http/client-ip.js";
import { rateLimit } from "../../../shared/http/rate-limit.js";
import { HttpError } from "../../../shared/http/http-error.js";
import { maxUserLength } from "../domain/auth.js";
import type { Login } from "../application/auth.js";
import type { Sessions } from "../application/ports.js";
import { readSessionCookie, sessionCookie, sessionCookieOptions } from "./session-cookie.js";

interface AuthRouterDependencies {
  login: Login;
  sessions: Sessions;
  requireAuth: RequestHandler;
}

/** /api/auth: login, logout y sesión actual. */
export function createAuthRouter({ login, sessions, requireAuth }: AuthRouterDependencies) {
  const router = Router();

  // Además del límite por usuario de `Login`: frena a quien prueba muchos nombres
  // distintos, que gastaría CPU en scrypt con cada uno.
  router.post(
    "/login",
    rateLimit({
      limit: 30,
      windowMs: 15 * 60 * 1000,
      message: "Demasiados intentos. Esperá unos minutos y volvé a probar.",
    }),
    asyncHandler(async (request, response) => {
      const { user, password } = request.body ?? {};
      if (typeof user !== "string" || typeof password !== "string" || !user || !password) {
        throw new HttpError(400, "The user and password fields are required.");
      }
      // Queda en el log quién entró y quién lo intentó. Nunca la contraseña.
      const attempt = { user: user.slice(0, maxUserLength), ip: clientIp(request) };
      const { user: authenticated, session } = await login.execute(user, password).catch((error: unknown) => {
        if (error instanceof DomainError) console.warn("Login rechazado:", { ...attempt, code: error.code });
        throw error;
      });
      console.info("Login:", attempt);
      response.cookie(sessionCookie, session.token, sessionCookieOptions(session.maxAge));
      response.json({ user: authenticated });
    }),
  );

  router.get("/me", requireAuth, (_request, response) => {
    response.json({ user: response.locals.adminUser });
  });

  // No pide sesión: salir con una ya vencida también tiene que borrar la cookie.
  router.post(
    "/logout",
    asyncHandler(async (request, response) => {
      const token = readSessionCookie(request);
      if (token) await sessions.close(token);
      response.clearCookie(sessionCookie, sessionCookieOptions());
      response.status(204).send();
    }),
  );

  return router;
}
