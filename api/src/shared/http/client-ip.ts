import { timingSafeEqual } from "node:crypto";
import type { Request } from "express";

function sameSecret(received: string | undefined, expected: string) {
  const actual = Buffer.from(received ?? "");
  const wanted = Buffer.from(expected);
  return actual.length === wanted.length && timingSafeEqual(actual, wanted);
}

/**
 * IP del visitante, para los límites de pedidos. La tienda llega por Vercel y
 * Railway pisa X-Forwarded-For con la IP de Vercel, así que la original viene en
 * X-Vercel-Forwarded-For. Ese encabezado lo puede escribir cualquiera que llame
 * directo a la API: solo vale si el pedido trae el secreto que agrega
 * `client/vercel.json`. Sin él, la IP es la que resuelve Express ("trust proxy").
 */
export function clientIp(request: Request, secret = process.env.PROXY_SECRET): string {
  const visitor = request.get("x-vercel-forwarded-for");
  if (visitor && secret && sameSecret(request.get("x-proxy-secret"), secret)) return visitor;
  return request.ip ?? "desconocida";
}
