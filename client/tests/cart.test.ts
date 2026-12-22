import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import {
  addToCart,
  CART_COMBOS_STORAGE_KEY,
  CART_STORAGE_KEY,
  getCartCombos,
  getCartItems,
  saveCartCombos,
} from "../src/utils/cart.ts";

const stored = new Map<string, string>();
const localStorage = {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => stored.set(key, value),
};
Object.assign(globalThis, { window: { localStorage } });

beforeEach(() => stored.clear());

test("agregar la misma planta dos veces suma las cantidades", () => {
  addToCart(1, 2);
  addToCart(2, 1);
  addToCart(1, 3);
  assert.deepEqual(getCartItems(), [
    { plantId: 1, quantity: 5 },
    { plantId: 2, quantity: 1 },
  ]);
});

test("guardar combos repetidos suma las cantidades y no toca las plantas", () => {
  saveCartCombos([
    { comboId: 4, quantity: 1 },
    { comboId: 4, quantity: 2 },
  ]);
  assert.deepEqual(getCartCombos(), [{ comboId: 4, quantity: 3 }]);
  assert.deepEqual(getCartItems(), []);
});

test("un carrito guardado con datos inválidos no rompe la tienda", () => {
  for (const [key, read] of [
    [CART_STORAGE_KEY, getCartItems],
    [CART_COMBOS_STORAGE_KEY, getCartCombos],
  ] as const) {
    assert.deepEqual(read(), []);
    for (const broken of ["{no es json", "null", '{"plantId":1}', '[null,{"plantId":1,"comboId":1,"quantity":0},{"plantId":"1","quantity":1}]']) {
      stored.set(key, broken);
      assert.deepEqual(read(), [], broken);
    }
  }
});
