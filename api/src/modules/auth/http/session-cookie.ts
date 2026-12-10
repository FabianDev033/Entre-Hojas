import type { CookieOptions, Request } from "express";

export const sessionCookie = "auth_token";

export const sessionCookieOptions = (maxAge?: number): CookieOptions => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  path: "/api",
  ...(maxAge === undefined ? {} : { maxAge }),
});

export const readSessionCookie = (request: Request) =>
  request.headers.cookie
    ?.split(";")
    .map((cookie) => cookie.trim().split("="))
    .find(([key]) => key === sessionCookie)
    ?.slice(1)
    .join("=");
