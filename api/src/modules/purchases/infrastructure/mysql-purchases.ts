import { and, asc, desc, eq, gte, lte, type SQL } from "drizzle-orm";
import type { Database } from "../../../shared/infrastructure/mysql/db.js";
import { compras, comprasDetalle, plantas } from "../../../db/schema.js";
import type { DateRange, PurchaseReadModel, PurchaseView } from "../application/purchase-queries.js";

export class MySqlPurchases implements PurchaseReadModel {
  constructor(private readonly db: Database) {}

  list({ from, to }: DateRange) {
    return this.query(
      and(from ? gte(compras.fecha, from) : undefined, to ? lte(compras.fecha, to) : undefined),
    );
  }

  async findById(id: number) {
    return (await this.query(eq(compras.id, id)))[0] ?? null;
  }

  /** Una consulta con joins; las filas (una por renglón) se agrupan por compra. */
  private async query(where?: SQL): Promise<PurchaseView[]> {
    const rows = await this.db
      .select({
        id: compras.id,
        fecha: compras.fecha,
        proveedor: compras.proveedor,
        observaciones: compras.observaciones,
        total: compras.total,
        anulada: compras.anulada,
        stockAplicado: compras.stockAplicado,
        version: compras.version,
        itemId: comprasDetalle.id,
        descripcion: comprasDetalle.descripcion,
        tipo: comprasDetalle.tipo,
        cantidad: comprasDetalle.cantidad,
        precioUnitario: comprasDetalle.precioUnitario,
        plantaId: comprasDetalle.plantaId,
        plantaNombre: plantas.nombre,
        plantaFamilia: plantas.familia,
      })
      .from(compras)
      .leftJoin(comprasDetalle, eq(comprasDetalle.compraId, compras.id))
      .leftJoin(plantas, eq(plantas.id, comprasDetalle.plantaId))
      .where(where)
      .orderBy(desc(compras.fecha), desc(compras.id), asc(comprasDetalle.id));

    const purchases = new Map<number, PurchaseView>();
    for (const row of rows) {
      let purchase = purchases.get(row.id);
      if (!purchase) {
        purchase = {
          id: row.id,
          fecha: row.fecha,
          proveedor: row.proveedor ?? "",
          observaciones: row.observaciones ?? "",
          total: Number(row.total),
          anulada: row.anulada,
          stockAplicado: row.stockAplicado,
          version: row.version,
          items: [],
        };
        purchases.set(row.id, purchase);
      }
      if (row.itemId === null || row.tipo === null) continue;
      purchase.items.push({
        // Los renglones de planta muestran el nombre actual de la planta.
        descripcion: row.tipo === "planta" && row.plantaNombre ? row.plantaNombre : (row.descripcion ?? ""),
        plantaFamilia: row.plantaFamilia ?? null,
        tipo: row.tipo,
        cantidad: Number(row.cantidad),
        precioUnitario: Number(row.precioUnitario),
        plantaId: row.plantaId,
      });
    }
    return [...purchases.values()];
  }
}
