import { eq, sql } from "drizzle-orm";
import type { Database } from "../../../shared/infrastructure/mysql/db.js";
import { users } from "../../../db/schema.js";
import type { UserAccounts } from "../application/ports.js";

export class MySqlUserAccounts implements UserAccounts {
  constructor(private readonly db: Database) {}

  async findByName(user: string) {
    const [row] = await this.db.select().from(users).where(eq(users.user, user)).limit(1);
    return row ? { id: row.id, user: row.user, passwordHash: row.password } : null;
  }

  async saveCredentials(user: string, passwordHash: string) {
    // `user` es único: si existe, solo cambia la contraseña. MySQL informa 1 fila al insertar y 2 al actualizar.
    const [result] = await this.db
      .insert(users)
      .values({ user, password: passwordHash })
      .onDuplicateKeyUpdate({ set: { password: sql`VALUES(${users.password})` } });
    return result.affectedRows === 1 ? "created" : "updated";
  }
}
