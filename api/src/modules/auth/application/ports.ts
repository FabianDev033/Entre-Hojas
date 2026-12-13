import type { AdminUser } from "../domain/auth.js";

export interface UserAccounts {
  findByName(user: string): Promise<(AdminUser & { passwordHash: string }) | null>;
  /** Crea el usuario o le cambia la contraseña. */
  saveCredentials(user: string, passwordHash: string): Promise<"created" | "updated">;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}

/** Sesión firmada que viaja en una cookie. */
export interface SessionTokens {
  issue(user: AdminUser): { token: string; maxAge: number };
  /** Devuelve el usuario de un token válido y vigente, o tira invalidSession. */
  verify(token: string): AdminUser;
}
