/**
 * Error de negocio. El dominio no sabe de HTTP: indica el tipo de problema
 * y el adaptador HTTP lo traduce a un código de estado.
 */
export type DomainErrorKind = "not_found" | "conflict" | "invalid" | "unauthorized" | "rate_limited";

export class DomainError extends Error {
  constructor(
    public readonly kind: DomainErrorKind,
    public readonly code: string,
    message: string,
    /** Solo para "rate_limited": cuánto falta para poder reintentar. */
    public readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "DomainError";
  }
}
