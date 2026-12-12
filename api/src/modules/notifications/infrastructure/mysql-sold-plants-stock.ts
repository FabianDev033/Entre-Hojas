import { eq, sql } from "drizzle-orm";
import type { Database } from "../../../shared/infrastructure/mysql/db.js";
import { ordenDetalle, plantas } from "../../../db/schema.js";
import type { SoldPlantsStock } from "../application/ports.js";

/** Plantas de una orden con su stock actual. Una planta repetida en la orden se suma. */
export class MySqlSoldPlantsStock implements SoldPlantsStock {
  constructor(private readonly db: Database) {}

  async forOrder(orderId: number) {
    const rows = await this.db
      .select({
        plantId: plantas.id,
        nombre: plantas.nombre,
        sold: sql<number>`SUM(${ordenDetalle.cantidad})`,
        stock: plantas.stock,
        stockMinimo: plantas.stockMinimo,
      })
      .from(ordenDetalle)
      .innerJoin(plantas, eq(plantas.id, ordenDetalle.plantasId))
      .where(eq(ordenDetalle.ordenesId, orderId))
      .groupBy(plantas.id);
    return rows.map((row) => ({ ...row, sold: Number(row.sold) }));
  }
}
