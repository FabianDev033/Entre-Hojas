import assert from "node:assert/strict";
import { test } from "node:test";
import {
  parsePurchaseDate,
  parsePurchaseRequest,
  parsePurchaseVersion,
} from "../../src/modules/purchases/http/purchase.request.js";

const input = {
  fecha: "2026-10-22",
  proveedor: " Vivero de prueba ",
  observaciones: " Reposición ",
  items: [{ descripcion: " Potus ", tipo: "planta", plantaId: 7, cantidad: 3, precioUnitario: 0.1 }],
};

test("el body se normaliza y el precio pasa a centavos", () => {
  const draft = parsePurchaseRequest({ ...input, total: 999 });
  assert.equal(draft.supplier, "Vivero de prueba");
  assert.equal(draft.notes, "Reposición");
  assert.equal(draft.lines[0].description, "Potus");
  assert.equal(draft.lines[0].unitPrice.cents, 10);
  assert.equal("total" in draft, false, "el total del cliente se ignora");
});

test("fechas, montos, cantidades y vínculos con inventario inválidos se rechazan", () => {
  assert.equal(parsePurchaseDate("2024-02-29"), "2024-02-29");
  for (const fecha of ["2026-02-29", "2026-04-31", "22/10/2026", "0000-01-01", null])
    assert.throws(() => parsePurchaseDate(fecha));
  for (const cantidad of [0, -1, 1.5, "2", 2_147_483_648, NaN])
    assert.throws(() => parsePurchaseRequest({ ...input, items: [{ ...input.items[0], cantidad }] }));
  for (const precioUnitario of [-1, "100", 1.001, Infinity, NaN, 100_000_000])
    assert.throws(() => parsePurchaseRequest({ ...input, items: [{ ...input.items[0], precioUnitario }] }));
  for (const patch of [
    { tipo: "no-existe" },
    { plantaId: null },
    { plantaId: "7" },
    { tipo: "maceta" },
    // Los ítems de planta toman el nombre de la planta: solo el resto necesita descripción.
    { tipo: "maceta", plantaId: null, descripcion: " " },
  ])
    assert.throws(() => parsePurchaseRequest({ ...input, items: [{ ...input.items[0], ...patch }] }));
  assert.throws(() => parsePurchaseRequest({ ...input, items: [] }));
  assert.throws(() => parsePurchaseRequest({ ...input, items: Array(101).fill(input.items[0]) }));
  assert.throws(() => parsePurchaseRequest({ ...input, proveedor: " " }));
  assert.throws(() => parsePurchaseRequest([]));
  assert.throws(() => parsePurchaseVersion("1"));
  assert.equal(parsePurchaseVersion(3), 3);
  const free = parsePurchaseRequest({
    ...input,
    items: [{ ...input.items[0], tipo: "maceta", plantaId: null, precioUnitario: 0 }],
  });
  assert.equal(free.lines[0].plantId, null);
});
