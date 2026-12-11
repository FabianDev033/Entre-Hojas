import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  disablePush,
  dismissPushPrompt,
  enablePush,
  fetchPublicKey,
  isPushPromptDismissed,
  isPushSupported,
  PushPermissionDenied,
  syncSubscription,
} from "../utils/pushNotifications";
import { isStandalone } from "../utils/displayMode";

/**
 * - unavailable: el navegador no tiene push, o el servidor no tiene claves.
 * - needs-install: iPhone/iPad fuera de la app instalada (ahí no hay push).
 * - denied: el permiso está bloqueado; se cambia desde los ajustes del navegador.
 */
export type PushState = "loading" | "unavailable" | "needs-install" | "denied" | "off" | "on";

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

function usePushState() {
  const [state, setState] = useState<PushState>("loading");
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(isPushPromptDismissed);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!isPushSupported()) {
        if (!cancelled) setState(isIos() && !isStandalone() ? "needs-install" : "unavailable");
        return;
      }
      const key = await fetchPublicKey();
      if (cancelled) return;
      if (!key) return setState("unavailable");
      setPublicKey(key);
      if (Notification.permission === "denied") return setState("denied");
      const subscribed = Notification.permission === "granted" && (await syncSubscription(key));
      if (!cancelled) setState(subscribed ? "on" : "off");
    })().catch((error) => {
      console.error("No se pudo revisar el estado de las notificaciones:", error);
      if (!cancelled) setState("unavailable");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Devuelve un mensaje para mostrar si algo salió mal; null si salió bien. */
  const enable = useCallback(async (): Promise<string | null> => {
    if (!publicKey) return "Las notificaciones no están disponibles.";
    setBusy(true);
    try {
      const tested = await enablePush(publicKey);
      setState("on");
      return tested ? null : "Quedaron activadas, pero el aviso de prueba no llegó a salir.";
    } catch (error) {
      if (error instanceof PushPermissionDenied) {
        setState(Notification.permission === "denied" ? "denied" : "off");
        return "Sin permiso no te pueden llegar los avisos.";
      }
      console.error("No se pudieron activar las notificaciones:", error);
      return "No se pudieron activar las notificaciones. Probá de nuevo.";
    } finally {
      setBusy(false);
    }
  }, [publicKey]);

  const disable = useCallback(async (): Promise<string | null> => {
    setBusy(true);
    try {
      await disablePush();
      setState("off");
      return null;
    } catch (error) {
      console.error("No se pudieron desactivar las notificaciones:", error);
      return "No se pudieron desactivar las notificaciones. Probá de nuevo.";
    } finally {
      setBusy(false);
    }
  }, []);

  const dismiss = useCallback(() => {
    dismissPushPrompt();
    setDismissed(true);
  }, []);

  return useMemo(
    () => ({ state, busy, dismissed, enable, disable, dismiss }),
    [state, busy, dismissed, enable, disable, dismiss],
  );
}

type PushContextValue = ReturnType<typeof usePushState>;
const PushContext = createContext<PushContextValue | null>(null);

/** Un solo estado para el aviso de "activar" y el botón del encabezado. */
export function PushProvider({ children }: { children: ReactNode }) {
  return <PushContext.Provider value={usePushState()}>{children}</PushContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePush() {
  const context = useContext(PushContext);
  if (!context) throw new Error("usePush debe usarse dentro de PushProvider");
  return context;
}
