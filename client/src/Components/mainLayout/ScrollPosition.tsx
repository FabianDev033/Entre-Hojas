import { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

const STORAGE_KEY = "entre-hojas:scroll";
/** Cuánto se espera a que la lista vuelva a cargar antes de dejar la página como está. */
const RESTORE_MS = 4000;

/** Altura en la que quedó cada página visitada, por entrada del historial. */
const positions = new Map<string, number>(readPositions());

function readPositions(): [string, number][] {
  try {
    return Object.entries(JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "{}"));
  } catch {
    return [];
  }
}

/**
 * Una página nueva arranca arriba; al volver, sigue donde había quedado. Las
 * listas se vuelven a pedir al volver, así que la altura se corrige mientras la
 * página crece, hasta que alguien toca la pantalla.
 */
export default function ScrollPosition() {
  const { key, pathname } = useLocation();
  // La primera página de una visita siempre tiene la misma clave: la ruta evita mezclarlas.
  const entry = `${key} ${pathname}`;
  const navigationType = useNavigationType();
  const previousPathname = useRef<string | null>(null);

  // De esto se encarga el componente: el navegador lo intenta antes de que esté la lista.
  useLayoutEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    const save = () => {
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(positions)));
      } catch {
        // Sin sessionStorage solo se pierde el lugar al recargar.
      }
    };
    window.addEventListener("pagehide", save);
    return () => {
      window.history.scrollRestoration = previous;
      window.removeEventListener("pagehide", save);
    };
  }, []);

  useLayoutEffect(() => {
    const isNewPage = previousPathname.current !== pathname;
    previousPathname.current = pathname;
    const target = navigationType === "POP" ? (positions.get(entry) ?? 0) : 0;
    let isRestoring = false;
    const observer = new ResizeObserver(() => restore());
    const restore = () => window.scrollTo({ top: target, behavior: "instant" });
    const stop = () => {
      isRestoring = false;
      observer.disconnect();
    };

    if (isNewPage) {
      restore();
      if (target > 0) {
        isRestoring = true;
        observer.observe(document.body);
      }
    } else {
      // Misma página con otra entrada (al elegir una categoría): sigue en la altura que tenía.
      positions.set(entry, window.scrollY);
    }
    const timer = window.setTimeout(stop, RESTORE_MS);

    // Mientras se corrige, la altura todavía no es la que eligió la persona.
    const remember = () => {
      if (!isRestoring) positions.set(entry, window.scrollY);
    };
    const gestures = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    window.addEventListener("scroll", remember, { passive: true });
    gestures.forEach((name) => window.addEventListener(name, stop, { passive: true }));
    // En el mismo commit que cambia la página: si no, el alto nuevo pisaría la posición guardada.
    return () => {
      stop();
      window.clearTimeout(timer);
      window.removeEventListener("scroll", remember);
      gestures.forEach((name) => window.removeEventListener(name, stop));
    };
  }, [entry, pathname, navigationType]);

  return null;
}
