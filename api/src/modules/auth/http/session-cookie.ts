import type { CookieOptions, Request } from "express";

export const sessionCookie = "auth_token";

type SameSite = "lax" | "strict" | "none";

/**
 * SESSION_COOKIE_SAMESITE (por defecto "lax"). Con client y API en dominios
 * distintos (vercel.app y up.railway.app) hace falta "none", que el navegador
 * solo acepta con Secure. Con un dominio propio (tienda.com y api.tienda.com)
 * alcanza "lax".
 */
export function sessionCookieSameSite(env: NodeJS.ProcessEnv = process.env): SameSite {
  const value = (env.SESSION_COOKIE_SAMESITE ?? "lax").toLowerCase();
  if (value !== "lax" && value !== "strict" && value !== "none") {
    throw new Error(`SESSION_COOKIE_SAMESITE inválido: "${value}". Usá lax, strict o none.`);
  }
  return value;
}

export const sessionCookieOptions = (maxAge?: number): CookieOptions => {
  const sameSite = sessionCookieSameSite();
  return {
    httpOnly: true,
    // SameSite=None sin Secure lo descarta el navegador.
    secure: process.env.NODE_ENV === "production" || sameSite === "none",
    sameSite,
    path: "/api",
    ...(maxAge === undefined ? {} : { maxAge }),
  };
};

export const readSessionCookie = (request: Request) =>
  request.headers.cookie
    ?.split(";")
    .map((cookie) => cookie.trim().split("="))
    .find(([key]) => key === sessionCookie)
    ?.slice(1)
    .join("=");
