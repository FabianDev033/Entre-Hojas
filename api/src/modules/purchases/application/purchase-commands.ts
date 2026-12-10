import type { UnitOfWork } from "../../../shared/application/unit-of-work.js";
import type { Money } from "../../../shared/domain/money.js";
import {
  applyStockChange,
  assertCanChange,
  purchaseErrors,
  purchaseTotal,
  stockChanges,
  type PurchaseDraft,
  type PurchaseLine,
  type PurchaseState,
} from "../domain/purchase.js";
import type { PurchaseQueries, PurchaseView } from "./purchase-queries.js";

/** Compra guardada, bloqueada hasta el fin de la transacción. */
export type LockedPurchase = PurchaseState & { lines: PurchaseLine[] };

/** Repositorios que comparten la transacción de cada comando. */
export interface PurchaseRepositories {
  purchases: {
    /** Bloquea la compra y sus renglones; null si no existe. */
    lock(id: number): Promise<LockedPurchase | null>;
    /** Crea la compra con el stock ya aplicado y devuelve su id. */
    insert(draft: PurchaseDraft, total: Money): Promise<number>;
    /** Reemplaza cabecera y renglones y sube la versión. */
    update(id: number, draft: PurchaseDraft, total: Money): Promise<void>;
    /** Marca la compra como anulada y sube la versión; los renglones quedan como historial. */
    markVoided(id: number): Promise<void>;
  };
  plants: {
    /** Nombre y stock de la planta, bloqueándola; null si no existe. */
    lock(id: number): Promise<{ name: string; stock: number } | null>;
    setStock(id: number, stock: number): Promise<void>;
  };
}

export type PurchaseUnitOfWork = UnitOfWork<PurchaseRepositories>;

/**
 * Bloquea cada planta involucrada (en orden de id), verifica que exista y, si la
 * compra mueve stock, aplica la diferencia entre lo que había y lo que queda.
 * Devuelve los renglones de planta con el nombre actual de la planta.
 */
async function reconcileStock(
  plants: PurchaseRepositories["plants"],
  before: readonly PurchaseLine[],
  after: readonly PurchaseLine[],
  applyStock: boolean,
): Promise<PurchaseLine[]> {
  const names = new Map<number, string>();
  for (const { plantId, delta } of stockChanges(before, after)) {
    const plant = await plants.lock(plantId);
    if (!plant) throw purchaseErrors.plantMissing();
    names.set(plantId, plant.name);
    if (applyStock && delta !== 0) await plants.setStock(plantId, applyStockChange(plant.stock, delta));
  }
  return after.map((line) =>
    line.plantId === null ? line : { ...line, description: names.get(line.plantId) ?? line.description },
  );
}

/** Registra una compra nueva y suma sus plantas al stock, todo o nada. */
export class RegisterPurchase {
  constructor(
    private readonly unitOfWork: PurchaseUnitOfWork,
    private readonly queries: PurchaseQueries,
  ) {}

  async execute(draft: PurchaseDraft): Promise<PurchaseView> {
    const total = purchaseTotal(draft.lines);
    const id = await this.unitOfWork.run(async ({ purchases, plants }) => {
      const lines = await reconcileStock(plants, [], draft.lines, true);
      return purchases.insert({ ...draft, lines }, total);
    });
    return this.queries.getById(id);
  }
}

/**
 * Edita una compra con bloqueo optimista (versión) y pesimista (FOR UPDATE):
 * solo se aplica la diferencia de stock entre la versión anterior y la nueva.
 * Las compras viejas, cargadas sin mover stock, se editan sin tocar inventario.
 */
export class EditPurchase {
  constructor(
    private readonly unitOfWork: PurchaseUnitOfWork,
    private readonly queries: PurchaseQueries,
  ) {}

  async execute(id: number, draft: PurchaseDraft, version: number): Promise<PurchaseView> {
    const total = purchaseTotal(draft.lines);
    await this.unitOfWork.run(async ({ purchases, plants }) => {
      const current = await purchases.lock(id);
      if (!current) throw purchaseErrors.notFound();
      assertCanChange(current, version);
      const lines = await reconcileStock(plants, current.lines, draft.lines, current.stockApplied);
      await purchases.update(id, { ...draft, lines }, total);
    });
    return this.queries.getById(id);
  }
}

/** Anula una compra y descuenta del stock lo que había sumado. Montos y renglones quedan. */
export class VoidPurchase {
  constructor(
    private readonly unitOfWork: PurchaseUnitOfWork,
    private readonly queries: PurchaseQueries,
  ) {}

  async execute(id: number, version: number): Promise<PurchaseView> {
    await this.unitOfWork.run(async ({ purchases, plants }) => {
      const current = await purchases.lock(id);
      if (!current) throw purchaseErrors.notFound();
      assertCanChange(current, version);
      await reconcileStock(plants, current.lines, [], current.stockApplied);
      await purchases.markVoided(id);
    });
    return this.queries.getById(id);
  }
}
