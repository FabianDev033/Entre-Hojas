import { and, eq, ne, sql } from "drizzle-orm";
import { Money } from "../../../shared/domain/money.js";
import type { Transaction } from "../../../shared/infrastructure/mysql/db.js";
import { ofertas, plantas } from "../../../db/schema.js";
import type { OfferRepositories } from "../application/offer-commands.js";

export const createOfferRepositories = (tx: Transaction): OfferRepositories => ({
  plants: {
    async lockPrice(id) {
      const [plant] = await tx
        .select({ precio: plantas.precio, discount: plantas.discount })
        .from(plantas)
        .where(eq(plantas.id, id))
        .for("update");
      return plant ? { price: Money.fromDecimal(plant.precio), discountPercent: plant.discount } : null;
    },
  },
  offers: {
    async save(plantId, offer) {
      const values = {
        cantidad: offer.quantity,
        precio: offer.packPrice.toDecimalString(),
        activa: offer.active,
        destacada: offer.featured,
        hasta: offer.endsOn,
        cupo: offer.packsLeft,
        actualizado: sql`NOW()`,
      };
      await tx.insert(ofertas).values({ plantaId: plantId, ...values }).onDuplicateKeyUpdate({ set: values });
    },
    async remove(plantId) {
      const [result] = await tx.delete(ofertas).where(eq(ofertas.plantaId, plantId));
      return result.affectedRows > 0;
    },
    async unfeatureOthers(plantId) {
      await tx
        .update(ofertas)
        .set({ destacada: false })
        .where(and(eq(ofertas.destacada, true), ne(ofertas.plantaId, plantId)));
    },
  },
});
