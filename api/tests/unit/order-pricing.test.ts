import assert from "node:assert/strict";
import { test } from "node:test";
import { Money } from "../../src/shared/domain/money.js";
import { DomainError } from "../../src/shared/domain/domain-error.js";
import { mergeLines, priceOrder, type PlantForSale } from "../../src/modules/orders/domain/order.js";

const plant = (id: number, overrides: Partial<PlantForSale> = {}): PlantForSale => ({
  id,
  price: Money.fromDecimal(7000),
  discountPercent: 0,
  stock: 10,
  enabled: true,
  visible: true,
  ...overrides,
});
const catalog = (...plants: PlantForSale[]) => new Map(plants.map((p) => [p.id, p]));
const errorCode = (code: string) => (error: unknown) =>
  error instanceof DomainError && error.code === code;

test("repeated plants are merged in cart order", () => {
  assert.deepEqual(
    mergeLines([
      { plantId: 4, quantity: 1 },
      { plantId: 2, quantity: 2 },
      { plantId: 4, quantity: 3 },
    ]),
    [
      { plantId: 4, quantity: 4 },
      { plantId: 2, quantity: 2 },
    ],
  );
});

test("the unit price applies the plant's discount and the total sums every line", () => {
  const order = priceOrder(
    [
      { plantId: 1, quantity: 2 },
      { plantId: 2, quantity: 1 },
    ],
    catalog(plant(1, { discountPercent: 5 }), plant(2, { price: Money.fromDecimal(10000) })),
  );
  assert.deepEqual(
    order.lines.map((line) => [line.plantId, line.quantity, line.unitPrice.toNumber()]),
    [
      [1, 2, 6650],
      [2, 1, 10000],
    ],
  );
  assert.equal(order.total.toNumber(), 23300);
});

test("missing, hidden, disabled or understocked plants reject the whole order", () => {
  assert.throws(() => priceOrder([{ plantId: 9, quantity: 1 }], catalog(plant(1))), errorCode("PLANT_NOT_FOUND"));
  assert.throws(
    () => priceOrder([{ plantId: 1, quantity: 1 }], catalog(plant(1, { enabled: false }))),
    errorCode("PLANT_DISABLED"),
  );
  assert.throws(
    () => priceOrder([{ plantId: 1, quantity: 1 }], catalog(plant(1, { visible: false }))),
    errorCode("PLANT_HIDDEN"),
    "a hidden plant left in an old cart cannot be bought",
  );
  assert.throws(
    () => priceOrder([{ plantId: 1, quantity: 2 }, { plantId: 1, quantity: 2 }], catalog(plant(1, { stock: 3 }))),
    errorCode("INSUFFICIENT_STOCK"),
    "merged quantities are checked against stock",
  );
});

test("stock equal to the requested quantity is enough", () => {
  const order = priceOrder([{ plantId: 1, quantity: 3 }], catalog(plant(1, { stock: 3 })));
  assert.equal(order.lines[0].quantity, 3);
});
