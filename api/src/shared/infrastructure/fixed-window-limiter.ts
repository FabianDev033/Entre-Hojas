export interface FixedWindowOptions {
  /** Intentos permitidos por clave dentro de cada ventana. */
  limit: number;
  windowMs: number;
  /** Tope de claves en memoria: al llegar, se descarta la más vieja. */
  maxKeys?: number;
  now?: () => number;
}

/**
 * Contador por clave (IP, usuario…), en memoria y con ventana fija. Alcanza con
 * una sola instancia de la API; con varias, cada una cuenta por su lado.
 */
export class FixedWindowLimiter {
  // Todas las ventanas duran lo mismo, así que el orden de inserción es el de vencimiento.
  private readonly entries = new Map<string, { count: number; resetAt: number }>();
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly maxKeys: number;
  private readonly now: () => number;

  constructor({ limit, windowMs, maxKeys = 10_000, now = Date.now }: FixedWindowOptions) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.maxKeys = maxKeys;
    this.now = now;
  }

  /** Cuenta un intento. Devuelve 0 si se permite, o cuántos segundos faltan para volver a probar. */
  hit(key: string): number {
    const time = this.now();
    this.dropExpired(time);
    const entry = this.entries.get(key);
    if (!entry) {
      if (this.entries.size >= this.maxKeys) this.dropOldest();
      this.entries.set(key, { count: 1, resetAt: time + this.windowMs });
      return 0;
    }
    if (entry.count >= this.limit) return Math.ceil((entry.resetAt - time) / 1000);
    entry.count++;
    return 0;
  }

  reset(key: string): void {
    this.entries.delete(key);
  }

  private dropExpired(time: number): void {
    for (const [key, { resetAt }] of this.entries) {
      if (resetAt > time) return;
      this.entries.delete(key);
    }
  }

  private dropOldest(): void {
    const oldest = this.entries.keys().next();
    if (!oldest.done) this.entries.delete(oldest.value);
  }
}
