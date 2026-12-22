import assert from "node:assert/strict";
import { test } from "node:test";
import { Money } from "../../src/shared/domain/money.js";
import { DomainError } from "../../src/shared/domain/domain-error.js";
import {
  comboDetails,
  combosAvailable,
  isComboOnSale,
  type ComboDetails,
} from "../../src/modules/catalog/domain/combo.js";
import { priceOrder, type ComboForSale, type PlantForSale } from "../../src/modules/orders/domain/order.js";

const errorCode = (code: string) => (error: unknown) => error instanceof DomainError && error.code === code;

const details = (overrides: Partial<ComboDetails> = {}): ComboDetails => ({
  name: " Combo navidad ",
  description: "  ",
  price: Money.fromDecimal(24000),
  visible: true,
  featured: false,
  endsOn: null,
  combosLeft: null,
  items: [
    { plantId: 1, quantity: 1 },
    { plantId: 2, quantity: 1 },
  ],
  ...overrides,
});

test("a combo needs a name, a price and at least two units of distinct plants", () => {
  const valid = comboDetails(details());
  assert.equal(valid.name, "Combo navidad");
  assert.equal(valid.description, null);
  assert.ok(comboDetails(details({ items: [{ plantId: 1, quantity: 2 }] })), "one plant twice is a combo");

  assert.throws(() => comboDetails(details({ name: "  " })), errorCode("combo_invalid_name"));
  assert.throws(() => comboDetails(details({ price: Money.zero() })), errorCode("combo_invalid_price"));
  assert.throws(() => comboDetails(details({ items: [{ plantId: 1, quantity: 1 }] })), errorCode("combo_too_few_units"));
  assert.throws(
    () => comboDetails(details({ items: [{ plantId: 1, quantity: 1 }, { plantId: 1, quantity: 1 }] })),
    errorCode("combo_repeated_plant"),
  );
  assert.throws(
    () => comboDetails(details({ items: [{ plantId: 1, quantity: 0 }, { plantId: 2, quantity: 2 }] })),
    errorCode("combo_invalid_quantity"),
  );
  assert.throws(() => comboDetails(details({ combosLeft: -1 })), errorCode("combo_invalid_cupo"));
  assert.throws(() => comboDetails(details({ endsOn: "2026-02-30" })), errorCode("combo_invalid_end"));
});

test("available combos come from the scarcest plant and the quota; a disabled plant breaks the combo", () => {
  const plants = [
    { quantity: 1, stock: 5, enabled: true },
    { quantity: 2, stock: 5, enabled: true },
  ];
  assert.equal(combosAvailable(plants, null), 2);
  assert.equal(combosAvailable(plants, 1), 1);
  assert.equal(combosAvailable([plants[0], { quantity: 1, stock: 5, enabled: false }], null), 0);
  assert.equal(combosAvailable([plants[0], { quantity: 1, stock: 0, enabled: true }], null), 0);
});

test("a combo is on sale while visible and until its last day", () => {
  assert.equal(isComboOnSale({ visible: true, endsOn: "2026-12-24" }, "2026-12-24"), true);
  assert.equal(isComboOnSale({ visible: true, endsOn: "2026-12-24" }, "2026-12-25"), false);
  assert.equal(isComboOnSale({ visible: false, endsOn: null }, "2026-12-13"), false);
});

const plant = (id: number, overrides: Partial<PlantForSale> = {}): PlantForSale => ({
  id,
  price: Money.fromDecimal(7000),
  discountPercent: 0,
  stock: 10,
  enabled: true,
  visible: true,
  ...overrides,
});
const combo = (overrides: Partial<ComboForSale> = {}): ComboForSale => ({
  id: 9,
  name: "Combo navidad",
  price: Money.fromDecimal(12000),
  visible: true,
  endsOn: null,
  combosLeft: null,
  items: [
    { plantId: 1, quantity: 1 },
    { plantId: 2, quantity: 1 },
  ],
  ...overrides,
});
const price = (combos: ComboForSale[], plants: PlantForSale[], lines = [{ comboId: 9, quantity: 1 }], loose: { plantId: number; quantity: number }[] = []) =>
  priceOrder(loose, new Map(plants.map((p) => [p.id, p])), "2026-12-13", {
    lines,
    forSale: new Map(combos.map((c) => [c.id, c])),
  });

test("a combo is charged at its fixed price, ignoring the plants' discount", () => {
  const order = price([combo()], [plant(1, { discountPercent: 50 }), plant(2)], [{ comboId: 9, quantity: 2 }]);
  assert.equal(order.total.toNumber(), 24000);
  assert.deepEqual(order.combos[0].plants, [
    { plantId: 1, quantity: 2 },
    { plantId: 2, quantity: 2 },
  ]);
  assert.deepEqual(order.lines, []);
});

test("checkout rejects hidden, expired, missing or sold out combos and disabled plants", () => {
  const plants = [plant(1), plant(2)];
  assert.throws(() => price([combo({ visible: false })], plants), errorCode("COMBO_UNAVAILABLE"));
  assert.throws(() => price([combo({ endsOn: "2026-12-12" })], plants), errorCode("COMBO_UNAVAILABLE"));
  assert.throws(() => price([], plants), errorCode("COMBO_NOT_FOUND"));
  assert.throws(() => price([combo({ combosLeft: 1 })], plants, [{ comboId: 9, quantity: 2 }]), errorCode("COMBO_SOLD_OUT"));
  assert.throws(() => price([combo()], [plant(1), plant(2, { enabled: false })]), errorCode("PLANT_DISABLED"));
  assert.doesNotThrow(() => price([combo()], [plant(1), plant(2, { visible: false })]), "hidden plants can go in a combo");
});

test("stock is checked against loose units plus the units inside combos", () => {
  const plants = [plant(1, { stock: 3 }), plant(2)];
  assert.doesNotThrow(() => price([combo()], plants, [{ comboId: 9, quantity: 1 }], [{ plantId: 1, quantity: 2 }]));
  assert.throws(
    () => price([combo()], plants, [{ comboId: 9, quantity: 2 }], [{ plantId: 1, quantity: 2 }]),
    errorCode("INSUFFICIENT_STOCK"),
  );
});

test("an order takes up to 10 units of a plant and 30 in total, combos included", () => {
  const plants = [1, 2, 3, 4].map((id) => plant(id, { stock: 500 }));
  const loose = (...quantities: number[]) => quantities.map((quantity, index) => ({ plantId: index + 1, quantity }));
  const order = (combos: number, lines: { plantId: number; quantity: number }[]) => () =>
    price([combo()], plants, combos ? [{ comboId: 9, quantity: combos }] : [], lines);

  assert.doesNotThrow(order(0, loose(10, 10, 10)));
  assert.doesNotThrow(order(5, loose(5, 5, 10)), "5 combos of 2 plants + 20 loose = 30");
  assert.throws(order(0, loose(11)), errorCode("TOO_MANY_UNITS"));
  assert.throws(order(0, [...loose(6), ...loose(5)]), errorCode("TOO_MANY_UNITS"), "split across lines");
  assert.throws(order(6, loose(5)), errorCode("TOO_MANY_UNITS"), "loose + combo units of the same plant");
  assert.throws(order(0, loose(10, 10, 10, 1)), errorCode("TOO_MANY_UNITS"));
});
