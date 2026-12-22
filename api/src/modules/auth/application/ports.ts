import type { AdminUser } from "../domain/auth.js";

export interface UserAccounts {
  findByName(user: string): Promise<(AdminUser & { passwordHash: string }) | null>;
  /** Crea el usuario o le cambia la contraseña; en ese caso también cierra todas sus sesiones. */
  saveCredentials(user: string, passwordHash: string): Promise<"created" | "updated">;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}

/** Cuenta los intentos de login por usuario. */
export interface LoginAttempts {
  /** Suma un intento. Devuelve 0 si se permite, o los segundos que faltan para reintentar. */
  hit(user: string): number;
  reset(user: string): void;
}

/** Sesiones abiertas del panel. El token viaja en una cookie. */
export interface Sessions {
  open(user: AdminUser): Promise<{ token: string; maxAge: number }>;
  /** El usuario de una sesión abierta y vigente, o null. */
  find(token: string): Promise<AdminUser | null>;
  close(token: string): Promise<void>;
}
