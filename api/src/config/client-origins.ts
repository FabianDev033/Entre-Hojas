/**
 * Direcciones desde las que se usa la tienda (CLIENT_ORIGIN), separadas por coma.
 * Se normalizan como las manda el navegador en `Origin`: sin "/" final ni ruta.
 * Un valor inválido corta el arranque: si no, recién se notaría cuando fallara una compra.
 */
export function clientOrigins(value = process.env.CLIENT_ORIGIN ?? "http://localhost:5173"): string[] {
  return value.split(",").map((entry) => {
    const url = URL.canParse(entry.trim()) ? new URL(entry.trim()) : null;
    if (url?.protocol !== "https:" && url?.protocol !== "http:") {
      throw new Error(`CLIENT_ORIGIN inválido: "${entry.trim()}". Usá direcciones completas separadas por coma.`);
    }
    return url.origin;
  });
}
