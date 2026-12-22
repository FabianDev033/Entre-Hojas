import type { RequestHandler } from "express";
import { asyncHandler } from "../../../shared/http/async-handler.js";
import type { Sessions } from "../application/ports.js";
import { authErrors } from "../domain/auth.js";
import { readSessionCookie } from "./session-cookie.js";

/** Corta con 401 si no hay una sesión abierta y vigente. Si la hay, deja su usuario en `response.locals.adminUser`. */
export const createRequireAuth = (sessions: Sessions): RequestHandler =>
  asyncHandler(async (request, response, next) => {
    const token = readSessionCookie(request);
    if (!token) throw authErrors.authenticationRequired();
    const user = await sessions.find(token);
    if (!user) throw authErrors.invalidSession();
    // Queda disponible para los handlers que registran quién hizo un cambio.
    response.locals.adminUser = user;
    next();
  });
