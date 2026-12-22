import { eq, inArray, sql } from "drizzle-orm";
import type { Database } from "../../../shared/infrastructure/mysql/db.js";
import { sesiones, users } from "../../../db/schema.js";
import type { UserAccounts } from "../application/ports.js";

export class MySqlUserAccounts implements UserAccounts {
  constructor(private readonly db: Database) {}

  async findByName(user: string) {
    const [row] = await this.db.select().from(users).where(eq(users.user, user)).limit(1);
    return row ? { id: row.id, user: row.user, passwordHash: row.password } : null;
  }

  async saveCredentials(user: string, passwordHash: string) {
    return this.db.transaction(async (tx) => {
      // `user` es único: si existe, solo cambia la contraseña. MySQL informa 1 fila al insertar y 2 al actualizar.
      const [result] = await tx
        .insert(users)
        .values({ user, password: passwordHash })
        .onDuplicateKeyUpdate({ set: { password: sql`VALUES(${users.password})` } });
      if (result.affectedRows === 1) return "created";
      const account = tx.select({ id: users.id }).from(users).where(eq(users.user, user));
      await tx.delete(sesiones).where(inArray(sesiones.usuarioId, account));
      return "updated";
    });
  }
}
