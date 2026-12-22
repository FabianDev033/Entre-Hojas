import assert from "node:assert/strict";
import { test } from "node:test";
import { exceedsOrderLimits } from "../src/utils/orderLimits.ts";

test("el tope por planta suma las sueltas y las que van en combos", () => {
  const plant = (plantId: number, quantity: number) => ({ plantId, name: `Planta ${plantId}`, quantity });
  const combo = (quantity: number) => ({ name: "Combo", quantity, plants: [{ plantId: 1, cantidad: 2 }] });

  assert.equal(exceedsOrderLimits([plant(1, 10)], []), false);
  assert.equal(exceedsOrderLimits([plant(1, 6)], [combo(2)]), false);
  assert.equal(exceedsOrderLimits([plant(1, 7)], [combo(2)]), true);
});

test("el tope del pedido suma todas las plantas", () => {
  const plants = [1, 2, 3].map((plantId) => ({ plantId, name: "", quantity: 10 }));
  assert.equal(exceedsOrderLimits(plants, []), false);
  assert.equal(exceedsOrderLimits([...plants, { plantId: 4, name: "", quantity: 1 }], []), true);
});
