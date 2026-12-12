import { useEffect } from "react";

const head = () => document.head;

function ensureTag<K extends "link" | "meta">(tag: K, key: string, attributes: Record<string, string>) {
  const selector = `${tag}[data-admin-pwa="${key}"]`;
  if (head().querySelector(selector)) return;
  const element = document.createElement(tag);
  element.dataset.adminPwa = key;
  Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
  head().appendChild(element);
}

/**
 * Hace instalable el panel: agrega el manifest y los meta de iOS solo en las
 * rutas del admin (la tienda no ofrece "instalar") y registra el service worker
 * con scope /admin. Se queda puesto al navegar a la tienda desde el panel: no molesta.
 * El color de la barra de estado (meta theme-color) lo maneja utils/adminTheme.ts,
 * porque sigue al tema claro u oscuro.
 *
 * El scope del manifest es "/" a propósito: cualquier página del sitio (login,
 * /admin a secas, un link a la tienda) se abre dentro de la app sin la barra de
 * Chrome con título y URL. En modo app, MainLayout manda la tienda al panel.
 */
export function useAdminPwa() {
  useEffect(() => {
    // Sin use-credentials el navegador pide el manifest sin cookies, y detrás de
    // un login (como la protección de los previews de Vercel) recibe un 401.
    ensureTag("link", "manifest", { rel: "manifest", href: "/admin.webmanifest", crossorigin: "use-credentials" });
    ensureTag("link", "apple-icon", { rel: "apple-touch-icon", href: "/pwa/apple-touch-icon.png" });
    ensureTag("meta", "capable", { name: "mobile-web-app-capable", content: "yes" });
    ensureTag("meta", "apple-capable", { name: "apple-mobile-web-app-capable", content: "yes" });
    ensureTag("meta", "apple-title", { name: "apple-mobile-web-app-title", content: "Entre Hojas" });
    ensureTag("meta", "apple-status", { name: "apple-mobile-web-app-status-bar-style", content: "default" });

    if ("serviceWorker" in navigator && import.meta.env.PROD) {
      navigator.serviceWorker
        .register("/admin-sw.js", { scope: "/admin" })
        .catch((error) => console.error("No se pudo registrar el service worker del panel:", error));
    }
  }, []);
}
