import assert from "node:assert/strict";
import { test } from "node:test";
import { Money } from "../../src/shared/domain/money.js";
import { DomainError } from "../../src/shared/domain/domain-error.js";
import {
  applyStockChange,
  purchaseTotal,
  stockChanges,
  type PurchaseDraft,
  type PurchaseLine,
} from "../../src/modules/purchases/domain/purchase.js";
import {
  PurchaseQueries,
  type DateRange,
  type PurchaseReadModel,
  type PurchaseView,
} from "../../src/modules/purchases/application/purchase-queries.js";
import {
  EditPurchase,
  RegisterPurchase,
  VoidPurchase,
  type LockedPurchase,
  type PurchaseRepositories,
  type PurchaseUnitOfWork,
} from "../../src/modules/purchases/application/purchase-commands.js";

const line = (patch: Partial<PurchaseLine> = {}): PurchaseLine => ({
  description: "Potus",
  type: "planta",
  quantity: 2,
  unitPrice: Money.fromCents(10),
  plantId: 7,
  ...patch,
});

const draft = (lines: PurchaseLine[]): PurchaseDraft => ({
  date: "2026-10-22",
  supplier: "Vivero",
  notes: "",
  lines,
});

const rejects = (code: string) => (error: unknown) => error instanceof DomainError && error.code === code;

test("el total se suma en centavos y tiene tope", () => {
  assert.equal(purchaseTotal([line({ quantity: 3 }), line({ quantity: 3 })]).toNumber(), 0.6);
  assert.throws(
    () => purchaseTotal([line({ quantity: 2, unitPrice: Money.fromCents(9_999_999_900) })]),
    rejects("purchase_total_too_high"),
  );
});

test("la diferencia de stock suma renglones repetidos y sale ordenada por planta", () => {
  const before = [line({ plantId: 9, quantity: 1 }), line({ plantId: 7, quantity: 2 })];
  const after = [line({ plantId: 7, quantity: 3 }), line({ plantId: 7, quantity: 3 }), line({ type: "maceta", plantId: null })];
  assert.deepEqual(stockChanges(before, after), [
    { plantId: 7, delta: 4 },
    { plantId: 9, delta: -1 },
  ]);
  assert.equal(applyStockChange(5, -5), 0);
  assert.throws(() => applyStockChange(1, -2), rejects("purchase_stock_unavailable"));
  assert.throws(() => applyStockChange(2_147_483_647, 1), rejects("purchase_stock_overflow"));
});

test("las consultas validan el rango y responden 404 si no existe", async () => {
  const queries = new PurchaseQueries({ list: async () => [], findById: async () => null });
  await assert.rejects(queries.list({ from: "2026-12-01", to: "2026-10-01" }), rejects("purchase_invalid_range"));
  await assert.rejects(queries.getById(1), rejects("purchase_not_found"));
});

/** Base en memoria con transacciones: si el trabajo falla, no queda nada aplicado. */
class InMemoryPurchases implements PurchaseReadModel, PurchaseUnitOfWork {
  stock = new Map([
    [7, { name: "Potus", stock: 4 }],
    [9, { name: "Monstera", stock: 1 }],
  ]);
  purchases = new Map<number, LockedPurchase & { draft: PurchaseDraft; total: Money }>();
  private nextId = 1;

  async list(_range: DateRange): Promise<PurchaseView[]> {
    return [...this.purchases.keys()].map((id) => this.view(id));
  }

  async findById(id: number) {
    return this.purchases.has(id) ? this.view(id) : null;
  }

  private view(id: number): PurchaseView {
    const p = this.purchases.get(id)!;
    return {
      id,
      fecha: p.draft.date,
      proveedor: p.draft.supplier,
      observaciones: p.draft.notes,
      total: p.total.toNumber(),
      anulada: p.voided,
      stockAplicado: p.stockApplied,
      version: p.version,
      items: p.lines.map((l) => ({
        descripcion: l.description,
        plantaFamilia: null,
        tipo: l.type,
        cantidad: l.quantity,
        precioUnitario: l.unitPrice.toNumber(),
        plantaId: l.plantId,
      })),
    };
  }

  async run<T>(work: (repositories: PurchaseRepositories) => Promise<T>): Promise<T> {
    const stock = new Map([...this.stock].map(([id, plant]) => [id, { ...plant }]));
    const purchases = new Map([...this.purchases].map(([id, p]) => [id, { ...p }]));
    let nextId = this.nextId;
    const result = await work({
      purchases: {
        lock: async (id) => purchases.get(id) ?? null,
        insert: async (d, total) => {
          const id = nextId++;
          purchases.set(id, { voided: false, stockApplied: true, version: 1, lines: d.lines, draft: d, total });
          return id;
        },
        update: async (id, d, total) => {
          const p = purchases.get(id)!;
          purchases.set(id, { ...p, lines: d.lines, draft: d, total, version: p.version + 1 });
        },
        markVoided: async (id) => {
          const p = purchases.get(id)!;
          purchases.set(id, { ...p, voided: true, version: p.version + 1 });
        },
      },
      plants: {
        lock: async (id) => stock.get(id) ?? null,
        setStock: async (id, value) => void (stock.get(id)!.stock = value),
      },
    });
    this.stock = stock;
    this.purchases = purchases;
    this.nextId = nextId;
    return result;
  }
}

const setup = () => {
  const db = new InMemoryPurchases();
  const queries = new PurchaseQueries(db);
  return {
    db,
    register: new RegisterPurchase(db, queries),
    edit: new EditPurchase(db, queries),
    void: new VoidPurchase(db, queries),
  };
};

test("registrar suma stock, calcula el total y usa el nombre de la planta", async () => {
  const { db, register } = setup();
  const created = await register.execute(
    draft([line({ description: "", quantity: 2 }), line({ quantity: 3, unitPrice: Money.fromCents(120_000) })]),
  );
  assert.equal(created.total, 3600.2);
  assert.equal(created.items[0].descripcion, "Potus");
  assert.equal(db.stock.get(7)!.stock, 9);
});

test("editar aplica solo la diferencia y rechaza versiones viejas", async () => {
  const { db, register, edit } = setup();
  const created = await register.execute(draft([line({ quantity: 5 })]));
  const edited = await edit.execute(created.id, draft([line({ quantity: 8 })]), 1);
  assert.equal(edited.version, 2);
  assert.equal(db.stock.get(7)!.stock, 12);
  await assert.rejects(edit.execute(created.id, draft([line({ quantity: 1 })]), 1), rejects("purchase_stale"));
  await assert.rejects(edit.execute(99, draft([line()]), 1), rejects("purchase_not_found"));
  assert.equal(db.stock.get(7)!.stock, 12);
});

test("si una planta falla, no se aplica nada (todo o nada)", async () => {
  const { db, register, edit } = setup();
  await assert.rejects(register.execute(draft([line(), line({ plantId: 404 })])), rejects("purchase_plant_missing"));
  assert.equal(db.stock.get(7)!.stock, 4);
  assert.equal(db.purchases.size, 0);
  const created = await register.execute(draft([line({ plantId: 9, quantity: 1 })]));
  db.stock.get(9)!.stock = 0;
  // Pasar la compra de Monstera a Potus: la Monstera ya se vendió, no se puede descontar.
  await assert.rejects(edit.execute(created.id, draft([line({ plantId: 7 })]), 1), rejects("purchase_stock_unavailable"));
  assert.equal(db.stock.get(7)!.stock, 4, "el stock de Potus no se tocó");
});

test("anular descuenta el stock, conserva el historial y no se repite", async () => {
  const { db, register, void: cancel, edit } = setup();
  const created = await register.execute(draft([line({ quantity: 3 })]));
  const voided = await cancel.execute(created.id, 1);
  assert.equal(voided.anulada, true);
  assert.equal(voided.total, 0.3);
  assert.equal(voided.items.length, 1);
  assert.equal(db.stock.get(7)!.stock, 4);
  await assert.rejects(cancel.execute(created.id, 2), rejects("purchase_voided"));
  await assert.rejects(edit.execute(created.id, draft([line()]), 2), rejects("purchase_voided"));
});

test("las compras viejas que no movieron stock se editan y anulan sin tocarlo", async () => {
  const { db, edit, void: cancel } = setup();
  db.purchases.set(5, {
    voided: false,
    stockApplied: false,
    version: 1,
    lines: [],
    draft: draft([]),
    total: Money.fromCents(10_000),
  });
  const edited = await edit.execute(5, draft([line({ quantity: 8 })]), 1);
  assert.equal(edited.stockAplicado, false);
  assert.equal(db.stock.get(7)!.stock, 4);
  await cancel.execute(5, 2);
  assert.equal(db.stock.get(7)!.stock, 4);
});
