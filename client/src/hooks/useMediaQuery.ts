import { useSyncExternalStore } from "react";

/** Devuelve si la media query coincide, y se actualiza al cambiar el tamaño de la ventana. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Breakpoint `lg` de Tailwind (1024px). */
export const useIsDesktop = () => useMediaQuery("(min-width: 1024px)");
