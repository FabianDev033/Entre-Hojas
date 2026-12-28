import { useEffect } from "react";

const STORE_TITLE = "Entre Hojas";

/** Título de la pestaña mientras se ve la página; al salir vuelve el de la tienda. */
export function usePageTitle(name: string | undefined) {
  useEffect(() => {
    if (!name) return;
    document.title = `${name} · ${STORE_TITLE}`;
    return () => {
      document.title = STORE_TITLE;
    };
  }, [name]);
}
