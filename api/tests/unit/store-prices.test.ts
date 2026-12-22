import assert from "node:assert/strict";
import { test } from "node:test";
import { priceWithOffer as serverPrice } from "../../src/modules/catalog/domain/offer.js";
import { maxUnitsPerOrder, maxUnitsPerPlant } from "../../src/shared/domain/limits.js";
import { Money } from "../../src/shared/domain/money.js";
import { MAX_UNITS_PER_ORDER, MAX_UNITS_PER_PLANT } from "../../../client/src/utils/orderLimits.ts";
import { discountedUnit, priceWithOffer } from "../../../client/src/utils/quantityOffer.ts";

// El client repite estas reglas para mostrar los precios. Se comparan contra las
// de la API para que el carrito nunca muestre un total distinto del que se cobra.

test("el precio con descuento es el mismo que cobra la API", () => {
  for (const price of [1, 99.99, 100.5, 1234.35, 7000, 18_999.9]) {
    for (let discount = 0; discount <= 100; discount += 1) {
      assert.equal(
        discountedUnit(price, discount),
        Money.fromDecimal(price).discount(discount).toNumber(),
        `${price} con ${discount} %`,
      );
    }
  }
});

test("la oferta por cantidad da el mismo total que la API", () => {
  for (const unit of [1000, 6999.99, 7000]) {
    for (const cupo of [null, 0, 1, 2]) {
      for (let quantity = 1; quantity <= maxUnitsPerPlant; quantity += 1) {
        for (const [cantidad, precio] of [[2, 13_000], [3, 18_000], [3, 2999.99]]) {
          const server = serverPrice(Money.fromDecimal(unit), quantity, {
            quantity: cantidad,
            packPrice: Money.fromDecimal(precio),
            packsLeft: cupo,
          });
          assert.deepEqual(priceWithOffer(unit, quantity, { cantidad, precio, cupo }), {
            packs: server.packs,
            total: server.total.toNumber(),
            discount: server.discount.toNumber(),
          });
        }
      }
    }
  }
});

test("7 unidades con 3 x $18.000 son 2 packs y una suelta", () => {
  assert.deepEqual(priceWithOffer(7000, 7, { cantidad: 3, precio: 18_000 }), { packs: 2, total: 43_000, discount: 6000 });
  assert.deepEqual(priceWithOffer(7000, 7, null), { packs: 0, total: 49_000, discount: 0 });
});

test("los topes del pedido son los de la API", () => {
  assert.equal(MAX_UNITS_PER_PLANT, maxUnitsPerPlant);
  assert.equal(MAX_UNITS_PER_ORDER, maxUnitsPerOrder);
});
