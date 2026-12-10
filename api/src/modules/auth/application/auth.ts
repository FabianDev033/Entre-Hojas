import { authErrors, minPasswordLength, type AdminUser } from "../domain/auth.js";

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

export class Login {
  constructor(
    private readonly accounts: UserAccounts,
    private readonly hasher: PasswordHasher,
    private readonly tokens: SessionTokens,
  ) {}

  async execute(user: string, password: string) {
    const account = await this.accounts.findByName(user);
    if (!account || !(await this.hasher.verify(password, account.passwordHash))) {
      throw authErrors.invalidCredentials();
    }
    const authenticated: AdminUser = { id: account.id, user: account.user };
    return { user: authenticated, session: this.tokens.issue(authenticated) };
  }
}

/** Crea un usuario del panel o le cambia la contraseña (script create-user). */
export class SetPassword {
  constructor(
    private readonly accounts: UserAccounts,
    private readonly hasher: PasswordHasher,
  ) {}

  async execute(user: string, password: string) {
    if (password.length < minPasswordLength) throw authErrors.weakPassword();
    return this.accounts.saveCredentials(user, await this.hasher.hash(password));
  }
}
