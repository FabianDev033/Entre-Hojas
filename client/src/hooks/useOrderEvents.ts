import { useEffect, useRef, useState } from "react";
import { API_BASE_URL } from "../utils/apiBaseUrl";

export type OrderEventType = "order.placed" | "order.status_changed";
export type OrderEventData = { orderId: number; estado: string; estadoAnterior?: string };
export type LiveStatus = "connecting" | "live" | "offline";

type Handlers = {
  /** Cada vez que se abre la conexión, incluidas las reconexiones. */
  onOpen: () => void;
  onEvent: (type: OrderEventType, data: OrderEventData) => void;
};

const eventTypes: OrderEventType[] = ["order.placed", "order.status_changed"];
const maxRetryMs = 30_000;

/**
 * Escucha GET /api/ordenes/eventos (SSE). El navegador reconecta solo cuando se
 * corta la conexión, pero si el server responde con error (por ejemplo, un 502
 * durante un deploy) el EventSource se cierra para siempre: en ese caso se
 * vuelve a crear, esperando cada vez más (1 s, 2 s, 4 s... hasta 30 s).
 */
export function useOrderEvents(handlers: Handlers): LiveStatus {
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    let source: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let retryMs = 1000;
    let stopped = false;

    const connect = () => {
      source = new EventSource(`${API_BASE_URL}/api/ordenes/eventos`, { withCredentials: true });
      source.onopen = () => {
        retryMs = 1000;
        setStatus("live");
        handlersRef.current.onOpen();
      };
      source.onerror = () => {
        setStatus("offline");
        if (source?.readyState !== EventSource.CLOSED || stopped) return;
        retryTimer = setTimeout(connect, retryMs);
        retryMs = Math.min(retryMs * 2, maxRetryMs);
      };
      for (const type of eventTypes) {
        source.addEventListener(type, (event) => {
          try {
            handlersRef.current.onEvent(type, JSON.parse((event as MessageEvent<string>).data));
          } catch (error) {
            console.error("Evento de órdenes inválido:", error);
          }
        });
      }
    };

    connect();
    return () => {
      stopped = true;
      clearTimeout(retryTimer);
      source?.close();
    };
  }, []);

  return status;
}
