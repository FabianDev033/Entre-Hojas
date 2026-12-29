import type { RequestHandler } from "express";

const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Rechaza escrituras que vienen de otra página. CORS solo impide leer la
 * respuesta: un formulario de otro sitio igual puede mandar un POST multipart
 * con la cookie de sesión si es SameSite=None. Los navegadores mandan Origin
 * en esos pedidos, así que alcanza con compararlo. Sin Origin (curl, scripts)
 * se deja pasar: la sesión sigue haciendo falta igual.
 */
export const sameOriginWrites =
  (allowedOrigins: readonly string[]): RequestHandler =>
  (request, response, next) => {
    const origin = request.headers.origin;
    if (safeMethods.has(request.method) || !origin || allowedOrigins.includes(origin)) {
      next();
      return;
    }
    response.status(403).json({ error: "Origin not allowed." });
  };
