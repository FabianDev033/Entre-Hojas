import { useEffect, useSyncExternalStore } from "react";
import {
  applyAdminTheme,
  getAdminTheme,
  setAdminTheme,
  subscribeAdminTheme,
} from "../utils/adminTheme";

/** Tema elegido y cómo cambiarlo (para el botón sol/luna). */
export function useAdminTheme() {
  const theme = useSyncExternalStore(subscribeAdminTheme, getAdminTheme);
  const toggle = () => setAdminTheme(theme === "dark" ? "light" : "dark");
  return { theme, toggle };
}

/** Aplica el tema mientras la pantalla del admin está montada; al salir a la tienda vuelve a claro. */
export function useApplyAdminTheme() {
  const { theme } = useAdminTheme();
  useEffect(() => {
    applyAdminTheme(theme);
    return () => applyAdminTheme(null);
  }, [theme]);
}
