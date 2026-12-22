import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lte } from "drizzle-orm";
import type { Database } from "../../../shared/infrastructure/mysql/db.js";
import { sesiones, users } from "../../../db/schema.js";
import { sessionLifetimeMs, type AdminUser } from "../domain/auth.js";
import type { Sessions } from "../application/ports.js";

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Sesiones en la tabla `sesiones`. El token es aleatorio y solo lo tiene el
 * navegador: la base guarda su hash, así una copia de la base no sirve para entrar.
 */
export class MySqlSessions implements Sessions {
  constructor(private readonly db: Database) {}

  async open(user: AdminUser) {
    const token = randomBytes(32).toString("base64url");
    const now = new Date();
    // Las vencidas ya no sirven: se limpian acá para no necesitar una tarea aparte.
    await this.db.delete(sesiones).where(lte(sesiones.vence, now));
    await this.db.insert(sesiones).values({
      tokenHash: hash(token),
      usuarioId: user.id,
      vence: new Date(now.getTime() + sessionLifetimeMs),
    });
    return { token, maxAge: sessionLifetimeMs };
  }

  async find(token: string) {
    const [user] = await this.db
      .select({ id: users.id, user: users.user })
      .from(sesiones)
      .innerJoin(users, eq(users.id, sesiones.usuarioId))
      .where(and(eq(sesiones.tokenHash, hash(token)), gt(sesiones.vence, new Date())));
    return user ?? null;
  }

  async close(token: string) {
    await this.db.delete(sesiones).where(eq(sesiones.tokenHash, hash(token)));
  }
}
