import assert from "node:assert/strict";
import { test } from "node:test";
import { maxCombosPerOrder, maxPerOrder } from "../src/utils/orderLimits.ts";

test("de una planta se puede elegir lo que hay, sin pasar el tope online", () => {
  assert.equal(maxPerOrder(1), 1);
  assert.equal(maxPerOrder(10), 10);
  assert.equal(maxPerOrder(44), 10);
  assert.equal(maxPerOrder(0), 0);
});

test("un combo que lleva varias unidades de una planta llega antes al tope", () => {
  const combo = (disponibles: number, ...cantidades: number[]) => ({
    disponibles,
    plantas: cantidades.map((cantidad) => ({ cantidad })),
  });
  assert.equal(maxCombosPerOrder(combo(20, 1, 1)), 10);
  assert.equal(maxCombosPerOrder(combo(20, 1, 3)), 3);
  assert.equal(maxCombosPerOrder(combo(2, 1, 3)), 2);
});
