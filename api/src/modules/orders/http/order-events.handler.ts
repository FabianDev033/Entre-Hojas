import type { RequestHandler } from "express";
import type { OrderEvent } from "../domain/order-events.js";

export interface OrderEventSource {
  subscribe(listener: (event: OrderEvent) => void): () => void;
}

/** Lo que viaja por el stream: lo justo para actualizar el panel, sin datos del cliente. */
const toPayload = (event: OrderEvent) =>
  event.type === "order.placed"
    ? { orderId: event.orderId, estado: event.status }
    : { orderId: event.orderId, estado: event.to, estadoAnterior: event.from };

/**
 * GET /api/ordenes/eventos: stream SSE (text/event-stream) con `order.placed` y
 * `order.status_changed`. El ping periódico evita que un proxy corte la
 * conexión por inactividad (Railway la cierra a los 5 minutos sin datos y a los
 * 15 minutos sí o sí); el navegador reconecta solo, esperando `retry` ms.
 */
export const createOrderEventsHandler =
  (events: OrderEventSource, heartbeatMs = 25_000): RequestHandler =>
  (request, response) => {
    response.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      // Evita que un proxy tipo nginx guarde el stream en buffer.
      "X-Accel-Buffering": "no",
    });
    response.write("retry: 3000\n\n");

    const unsubscribe = events.subscribe((event) => {
      response.write(`event: ${event.type}\ndata: ${JSON.stringify(toPayload(event))}\n\n`);
    });
    const heartbeat = setInterval(() => response.write(": ping\n\n"), heartbeatMs);

    request.on("close", () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  };
