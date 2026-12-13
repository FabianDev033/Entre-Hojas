import type { RequestHandler } from "express";
import type { SessionTokens } from "../application/ports.js";
import { authErrors } from "../domain/auth.js";
import { readSessionCookie } from "./session-cookie.js";

/** Corta con 401 si no hay una sesión válida y vigente. Si la hay, la deja en `response.locals.adminUser`. */
export const createRequireAuth =
  (tokens: SessionTokens): RequestHandler =>
  (request, response, next) => {
    try {
      const token = readSessionCookie(request);
      if (!token) throw authErrors.authenticationRequired();
      // Queda disponible para los handlers que registran quién hizo un cambio.
      response.locals.adminUser = tokens.verify(token);
      next();
    } catch (error) {
      next(error);
    }
  };
