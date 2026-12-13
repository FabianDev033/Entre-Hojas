import { authErrors, minPasswordLength, type AdminUser } from "../domain/auth.js";
import type { PasswordHasher, SessionTokens, UserAccounts } from "./ports.js";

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
