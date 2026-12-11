import { eq, sql, type SQL } from "drizzle-orm";
import type { Database } from "../../../shared/infrastructure/mysql/db.js";
import { pushSuscripciones } from "../../../db/schema.js";
import type { PushSubscriptions } from "../application/ports.js";
import type { PushSubscription } from "../domain/push.js";

export class MySqlPushSubscriptions implements PushSubscriptions {
  constructor(private readonly db: Database) {}

  async save(subscription: PushSubscription, userId: number) {
    await this.db
      .insert(pushSuscripciones)
      .values({
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        usuarioId: userId,
      })
      // El navegador puede renovar las claves de un mismo endpoint.
      .onDuplicateKeyUpdate({
        set: {
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
          usuarioId: userId,
          creada: sql`CURRENT_TIMESTAMP`,
        },
      });
  }

  async remove(endpoint: string) {
    await this.db.delete(pushSuscripciones).where(eq(pushSuscripciones.endpoint, endpoint));
  }

  async find(endpoint: string): Promise<PushSubscription | null> {
    return (await this.select(eq(pushSuscripciones.endpoint, endpoint)))[0] ?? null;
  }

  list(): Promise<PushSubscription[]> {
    return this.select();
  }

  private async select(where?: SQL) {
    const rows = await this.db
      .select({ endpoint: pushSuscripciones.endpoint, p256dh: pushSuscripciones.p256dh, auth: pushSuscripciones.auth })
      .from(pushSuscripciones)
      .where(where);
    return rows.map(({ endpoint, p256dh, auth }) => ({ endpoint, keys: { p256dh, auth } }));
  }
}
