/**
 * Error de negocio. El dominio no sabe de HTTP: indica el tipo de problema
 * y el adaptador HTTP lo traduce a un código de estado.
 */
export type DomainErrorKind = "not_found" | "conflict" | "invalid" | "unauthorized";

export class DomainError extends Error {
  constructor(
    public readonly kind: DomainErrorKind,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}
