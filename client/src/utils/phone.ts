/** Con código de área: en Argentina son 10 dígitos (2657 + número). Sin eso no se puede armar el link de WhatsApp. */
const MIN_DIGITS = 10;
/** Máximo de un número internacional (E.164). */
const MAX_DIGITS = 15;

/** Misma regla que valida la API en el checkout. */
export function isValidPhone(value: string): boolean {
  const digits = value.replace(/\D/g, "").length;
  return digits >= MIN_DIGITS && digits <= MAX_DIGITS;
}
