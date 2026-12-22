// Dónde va el fondo de hojas detrás del header (el inicio lo dibuja la propia página).
// - "all": en todas las pantallas.
// - "desktop": solo desde lg; en el celu esas páginas tienen su propio diseño de header.
export type LeafBackgroundMode = "all" | "desktop" | null;

export function leafBackgroundFor(pathname: string): LeafBackgroundMode {
  if (pathname === "/categories" || pathname.startsWith("/categories/")) return "all";
  if (pathname.startsWith("/orden/")) return "all";
  if (pathname === "/about" || pathname === "/cart" || pathname.startsWith("/detalle/") || pathname.startsWith("/combo/")) {
    return "desktop";
  }
  return null;
}

/** Páginas donde el fondo de hojas queda solo en la franja del encabezado (las tarjetas van sobre liso). */
export function leafBackgroundIsShort(pathname: string): boolean {
  return pathname === "/categories" || pathname === "/about";
}
