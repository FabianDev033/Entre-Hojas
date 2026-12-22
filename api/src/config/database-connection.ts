import type { ConnectionOptions } from "mysql2/promise";

const required = ["DB_HOST", "DB_NAME", "DB_USER"] as const;

/** Hosts a los que se llega sin salir a internet: la misma máquina o la red privada de Railway. */
const isPrivateHost = (host: string) =>
  host === "localhost" || host === "127.0.0.1" || host.endsWith(".railway.internal");

/**
 * Datos de conexión a MySQL (variables DB_*), los mismos para la API, las migraciones y el seed.
 *
 * MySQL no recibe la contraseña en texto plano: o viaja por TLS, o cifrada con una
 * clave que manda el servidor. mysql2 pide autorizar esto último, porque en una red
 * ajena alguien podría cambiar esa clave; por eso solo se permite en hosts privados
 * y el resto va por TLS. El certificado de MySQL es autofirmado: cifra, pero no se
 * puede validar quién lo emitió.
 */
export function databaseConnection(env: NodeJS.ProcessEnv = process.env): ConnectionOptions {
  for (const key of required) {
    if (!env[key]) throw new Error(`Missing required database environment variable: ${key}`);
  }
  return {
    host: env.DB_HOST,
    port: Number(env.DB_PORT ?? 3306),
    database: env.DB_NAME,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    ...(isPrivateHost(env.DB_HOST!) ? { allowPublicKeyRetrieval: true } : { ssl: { rejectUnauthorized: false } }),
  };
}
