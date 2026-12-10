import type { RequestHandler } from "express";
import { container } from "../../../main/container.js";
import { authErrors } from "../domain/auth.js";
import { readSessionCookie } from "./session-cookie.js";

/** Corta con 401 si no hay una sesión válida y vigente. */
export const requireAuth: RequestHandler = (request, _response, next) => {
  try {
    const token = readSessionCookie(request);
    if (!token) throw authErrors.authenticationRequired();
    container.sessionTokens.verify(token);
    next();
  } catch (error) {
    next(error);
  }
};
