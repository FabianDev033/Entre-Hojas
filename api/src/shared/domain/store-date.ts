/** Zona horaria del vivero: las fechas de fin de oferta son días de Argentina. */
export const storeTimeZone = "America/Argentina/Buenos_Aires";

/** Lo mismo como offset fijo, para MySQL (Argentina no tiene horario de verano desde 2009). */
export const storeUtcOffset = "-03:00";

/** Día de hoy en el vivero, como "AAAA-MM-DD" (mismo formato que las columnas DATE). */
export function todayInStore(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: storeTimeZone }).format(now);
}
