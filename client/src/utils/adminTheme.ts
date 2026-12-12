// Tema claro / oscuro del panel de administración. La tienda siempre queda clara.
// Se guarda en el navegador; index.html lo aplica antes de que cargue React para
// que el panel no parpadee en claro al abrirlo.
export type AdminTheme = "light" | "dark";

export const ADMIN_THEME_KEY = "entre-hojas:admin-theme";

const listeners = new Set<() => void>();

function readStored(): AdminTheme {
  try {
    return localStorage.getItem(ADMIN_THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

let current: AdminTheme = readStored();

export const getAdminTheme = () => current;

export function setAdminTheme(theme: AdminTheme) {
  current = theme;
  try {
    localStorage.setItem(ADMIN_THEME_KEY, theme);
  } catch {
    // Sin localStorage (modo privado estricto) el tema dura hasta recargar.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeAdminTheme(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Pone o saca el tema en <html>: ahí viven las variables de color de toda la app. */
export function applyAdminTheme(theme: AdminTheme | null) {
  const root = document.documentElement;
  if (theme === "dark") root.dataset.theme = "dark";
  else delete root.dataset.theme;
}
