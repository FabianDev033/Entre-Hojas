/**
 * Bus de eventos en memoria: lo que se publica les llega a los suscriptores de
 * este mismo proceso. Alcanza mientras la API corra en una sola instancia; con
 * más de una, se cambia por un adaptador con Redis o similar sin tocar los casos de uso.
 */
export class InProcessEventBus<Event> {
  private readonly listeners = new Set<(event: Event) => void>();

  /** Nunca tira: si un suscriptor falla, se registra y los demás reciben el evento igual. */
  publish(event: Event): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (error) {
        console.error("Un suscriptor de eventos falló:", error);
      }
    }
  }

  /** Devuelve la función para desuscribirse. */
  subscribe(listener: (event: Event) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  get subscriberCount(): number {
    return this.listeners.size;
  }
}
