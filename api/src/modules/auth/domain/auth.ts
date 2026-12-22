import { DomainError } from "../../../shared/domain/domain-error.js";

/** Usuario del panel, tal como se expone (nunca con su hash). */
export interface AdminUser {
  id: number;
  user: string;
}

export const minPasswordLength = 8;
/** Largo de la columna `users.user`: un nombre más largo no puede existir. */
export const maxUserLength = 45;

export const sessionLifetimeMs = 8 * 60 * 60 * 1000;

/** Contraseñas que se pueden probar por usuario en cada ventana. Entrar bien reinicia la cuenta. */
export const loginAttemptLimit = { limit: 5, windowMs: 15 * 60 * 1000 };

export const authErrors = {
  // Mismo mensaje para usuario inexistente y contraseña incorrecta: no revela qué usuarios existen.
  invalidCredentials: () => new DomainError("unauthorized", "invalid_credentials", "Invalid user or password."),
  tooManyAttempts: (retryAfterSeconds: number) =>
    new DomainError(
      "rate_limited",
      "too_many_attempts",
      "Demasiados intentos. Esperá unos minutos y volvé a probar.",
      retryAfterSeconds,
    ),
  authenticationRequired: () => new DomainError("unauthorized", "authentication_required", "Authentication required."),
  invalidSession: () => new DomainError("unauthorized", "invalid_session", "Invalid session."),
  weakPassword: () =>
    new DomainError("invalid", "weak_password", `La contraseña debe tener al menos ${minPasswordLength} caracteres.`),
};
