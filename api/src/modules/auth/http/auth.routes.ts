import { Router } from "express";
import { asyncHandler } from "../../../shared/http/async-handler.js";
import { HttpError } from "../../../shared/http/http-error.js";
import { authErrors } from "../domain/auth.js";
import type { Login } from "../application/auth.js";
import type { SessionTokens } from "../application/ports.js";
import { readSessionCookie, sessionCookie, sessionCookieOptions } from "./session-cookie.js";

/** /api/auth: login, logout y sesión actual. */
export function createAuthRouter({ login, sessionTokens }: { login: Login; sessionTokens: SessionTokens }) {
  const router = Router();

  router.post(
    "/login",
    asyncHandler(async (request, response) => {
      const { user, password } = request.body ?? {};
      if (typeof user !== "string" || typeof password !== "string" || !user || !password) {
        throw new HttpError(400, "The user and password fields are required.");
      }
      const { user: authenticated, session } = await login.execute(user, password);
      response.cookie(sessionCookie, session.token, sessionCookieOptions(session.maxAge));
      response.json({ user: authenticated });
    }),
  );

  router.get(
    "/me",
    asyncHandler(async (request, response) => {
      const token = readSessionCookie(request);
      if (!token) throw authErrors.authenticationRequired();
      response.json({ user: sessionTokens.verify(token) });
    }),
  );

  router.post("/logout", (_request, response) => {
    response.clearCookie(sessionCookie, sessionCookieOptions());
    response.status(204).send();
  });

  return router;
}
