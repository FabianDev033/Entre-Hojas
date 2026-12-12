/** Zona horaria del vivero: las fechas de fin de oferta son días de Argentina. */
export const storeTimeZone = "America/Argentina/Buenos_Aires";

/** Día de hoy en el vivero, como "AAAA-MM-DD" (mismo formato que las columnas DATE). */
export function todayInStore(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: storeTimeZone }).format(now);
}
