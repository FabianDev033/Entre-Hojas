import { authErrors, maxUserLength, minPasswordLength, type AdminUser } from "../domain/auth.js";
import type { LoginAttempts, PasswordHasher, SessionTokens, UserAccounts } from "./ports.js";

export class Login {
  constructor(
    private readonly accounts: UserAccounts,
    private readonly hasher: PasswordHasher,
    private readonly tokens: SessionTokens,
    private readonly attempts: LoginAttempts,
  ) {}

  async execute(user: string, password: string) {
    if (user.length > maxUserLength) throw authErrors.invalidCredentials();
    const account = await this.accounts.findByName(user);
    // Se cuenta por el nombre guardado: MySQL compara sin mayúsculas ni acentos, y
    // "Admin" y "ádmin" tienen que gastar el mismo cupo. Se suma antes de verificar
    // para que los intentos simultáneos no pasen todos juntos.
    const attemptKey = (account?.user ?? user).toLowerCase();
    const retryAfter = this.attempts.hit(attemptKey);
    if (retryAfter > 0) throw authErrors.tooManyAttempts(retryAfter);
    if (!account) {
      // Mismo trabajo que verificar: si no, la respuesta rápida delata qué usuarios existen.
      await this.hasher.hash(password);
      throw authErrors.invalidCredentials();
    }
    if (!(await this.hasher.verify(password, account.passwordHash))) throw authErrors.invalidCredentials();
    this.attempts.reset(attemptKey);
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
