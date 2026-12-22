import { DrizzleQueryError } from "drizzle-orm";

/**
 * Lo que va al log cuando falla algo inesperado. El mensaje de Drizzle y el error
 * de MySQL incluyen los valores de la consulta (nombre, teléfono y dirección en el
 * checkout), así que de una consulta fallida solo quedan el SQL con `?`, el código y dónde pasó.
 */
export function loggableError(error: unknown): unknown {
  if (!(error instanceof DrizzleQueryError)) return error;
  return {
    name: "DrizzleQueryError",
    code: (error.cause as NodeJS.ErrnoException | undefined)?.code,
    query: error.query,
    at: error.stack?.split("\n").filter((line) => /^\s+at /.test(line)),
  };
}
