import type { Sessions } from "../../src/modules/auth/application/ports.js";
import type { AdminUser } from "../../src/modules/auth/domain/auth.js";

/** Sesiones en memoria, para probar rutas y casos de uso sin base. */
export class InMemorySessions implements Sessions {
  private readonly users = new Map<string, AdminUser>();
  private opened = 0;

  async open(user: AdminUser) {
    const token = `token-${++this.opened}`;
    this.users.set(token, user);
    return { token, maxAge: 1000 };
  }
  async find(token: string) {
    return this.users.get(token) ?? null;
  }
  async close(token: string) {
    this.users.delete(token);
  }
}
