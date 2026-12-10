import { purchaseErrors, type PurchaseItemType } from "../domain/purchase.js";

export interface PurchaseItemView {
  descripcion: string;
  plantaFamilia: string | null;
  tipo: PurchaseItemType;
  cantidad: number;
  precioUnitario: number;
  plantaId: number | null;
}

/** Vista de una compra para el panel (mismo JSON que antes de la migración). */
export interface PurchaseView {
  id: number;
  fecha: string;
  proveedor: string;
  observaciones: string;
  total: number;
  anulada: boolean;
  stockAplicado: boolean;
  version: number;
  items: PurchaseItemView[];
}

/** Rango de fechas AAAA-MM-DD, ambos extremos incluidos. */
export interface DateRange {
  from?: string;
  to?: string;
}

/** Puerto de lectura: el adaptador arma las vistas directamente desde SQL. */
export interface PurchaseReadModel {
  list(range: DateRange): Promise<PurchaseView[]>;
  findById(id: number): Promise<PurchaseView | null>;
}

export class PurchaseQueries {
  constructor(private readonly readModel: PurchaseReadModel) {}

  async list(range: DateRange = {}): Promise<PurchaseView[]> {
    if (range.from && range.to && range.from > range.to) throw purchaseErrors.invalidRange();
    return this.readModel.list(range);
  }

  async getById(id: number): Promise<PurchaseView> {
    const purchase = await this.readModel.findById(id);
    if (!purchase) throw purchaseErrors.notFound();
    return purchase;
  }
}
