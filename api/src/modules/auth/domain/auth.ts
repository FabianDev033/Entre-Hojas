import { DomainError } from "../../../shared/domain/domain-error.js";

/** Usuario del panel, tal como se expone (nunca con su hash). */
export interface AdminUser {
  id: number;
  user: string;
}

export const minPasswordLength = 8;

export const authErrors = {
  // Mismo mensaje para usuario inexistente y contraseña incorrecta: no revela qué usuarios existen.
  invalidCredentials: () => new DomainError("unauthorized", "invalid_credentials", "Invalid user or password."),
  authenticationRequired: () => new DomainError("unauthorized", "authentication_required", "Authentication required."),
  invalidSession: () => new DomainError("unauthorized", "invalid_session", "Invalid session."),
  weakPassword: () =>
    new DomainError("invalid", "weak_password", `La contraseña debe tener al menos ${minPasswordLength} caracteres.`),
};
