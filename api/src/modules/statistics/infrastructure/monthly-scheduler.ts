import type { CaptureCompletedMonths } from "../application/dashboard.js";

// Node reduce a 1 ms cualquier timeout mayor a este valor.
const maxTimeoutMs = 2_147_483_647;

/** Guarda la foto de los meses cerrados al arrancar y el día 1 de cada mes a las 00:05. */
export class MonthlyStatisticsScheduler {
  private timer: NodeJS.Timeout | undefined;

  constructor(private readonly capture: CaptureCompletedMonths) {}

  start(): void {
    void this.run();
    this.scheduleNextRun();
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
  }

  private run(): Promise<void> {
    return this.capture.execute().catch((error: unknown) => {
      console.error("Unable to save monthly statistics.", error);
    });
  }

  private scheduleNextRun(): void {
    const now = new Date();
    const nextRun = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 5, 0, 0);
    const delay = nextRun.getTime() - now.getTime();
    if (delay > maxTimeoutMs) {
      this.timer = setTimeout(() => this.scheduleNextRun(), maxTimeoutMs);
      return;
    }
    this.timer = setTimeout(() => void this.run().finally(() => this.scheduleNextRun()), delay);
  }
}
