import { Router } from "express";
import { asyncHandler } from "../../../utils/async-handler.js";
import { HttpError } from "../../../utils/http-error.js";
import { container } from "../../../main/container.js";
import { authErrors } from "../domain/auth.js";
import { readSessionCookie, sessionCookie, sessionCookieOptions } from "./session-cookie.js";

/** /api/auth: login, logout y sesión actual. */
export const authRouter = Router();

authRouter.post(
  "/login",
  asyncHandler(async (request, response) => {
    const { user, password } = request.body ?? {};
    if (typeof user !== "string" || typeof password !== "string" || !user || !password) {
      throw new HttpError(400, "The user and password fields are required.");
    }
    const { user: authenticated, session } = await container.login.execute(user, password);
    response.cookie(sessionCookie, session.token, sessionCookieOptions(session.maxAge));
    response.json({ user: authenticated });
  }),
);

authRouter.get(
  "/me",
  asyncHandler(async (request, response) => {
    const token = readSessionCookie(request);
    if (!token) throw authErrors.authenticationRequired();
    response.json({ user: container.sessionTokens.verify(token) });
  }),
);

authRouter.post("/logout", (_request, response) => {
  response.clearCookie(sessionCookie, sessionCookieOptions());
  response.status(204).send();
});
