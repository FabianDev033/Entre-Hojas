import assert from "node:assert/strict";
import { test } from "node:test";
import { Money } from "../../src/shared/domain/money.js";
import { DomainError } from "../../src/shared/domain/domain-error.js";
import { todayInStore } from "../../src/shared/domain/store-date.js";
import {
  isOfferAvailable,
  priceWithOffer,
  quantityOffer,
  type QuantityOffer,
} from "../../src/modules/catalog/domain/offer.js";
import { priceOrder, type PlantForSale } from "../../src/modules/orders/domain/order.js";

const unit = Money.fromDecimal(7000);
const offer = (overrides: Partial<QuantityOffer> = {}): QuantityOffer => ({
  quantity: 3,
  packPrice: Money.fromDecimal(18000),
  active: true,
  featured: false,
  endsOn: null,
  packsLeft: null,
  ...overrides,
});
const errorCode = (code: string) => (error: unknown) => error instanceof DomainError && error.code === code;

test("the pack price only kicks in once the quantity is reached, the rest is charged per unit", () => {
  const priced = (quantity: number) => priceWithOffer(unit, quantity, offer());
  assert.deepEqual([priced(2).packs, priced(2).total.toNumber(), priced(2).discount.toNumber()], [0, 14000, 0]);
  assert.deepEqual([priced(3).packs, priced(3).total.toNumber(), priced(3).discount.toNumber()], [1, 18000, 3000]);
  assert.deepEqual([priced(7).packs, priced(7).total.toNumber(), priced(7).discount.toNumber()], [2, 43000, 6000]);
  assert.equal(priceWithOffer(unit, 3, null).total.toNumber(), 21000);
});

test("the quota caps the packs and a pack that is not cheaper is ignored", () => {
  const capped = priceWithOffer(unit, 9, offer({ packsLeft: 2 }));
  assert.deepEqual([capped.packs, capped.total.toNumber()], [2, 57000]);
  // Si después la planta tiene un % mayor, el pack ya no conviene: se cobra lo normal.
  const cheaperUnit = Money.fromDecimal(5000);
  const ignored = priceWithOffer(cheaperUnit, 3, offer());
  assert.deepEqual([ignored.packs, ignored.total.toNumber()], [0, 15000]);
});

test("an offer is available while on, before its end day and with quota left", () => {
  const base = { active: true, endsOn: "2026-12-31", packsLeft: 3 };
  assert.equal(isOfferAvailable(base, "2026-12-31"), true, "the end day still counts");
  assert.equal(isOfferAvailable(base, "2027-01-01"), false);
  assert.equal(isOfferAvailable({ ...base, active: false }, "2026-12-12"), false);
  assert.equal(isOfferAvailable({ ...base, packsLeft: 0 }, "2026-12-12"), false);
  assert.equal(isOfferAvailable({ active: true, endsOn: null, packsLeft: null }, "2030-01-01"), true);
});

test("offer validation: quantity, positive price cheaper than single units, quota and end date", () => {
  assert.equal(quantityOffer(offer(), unit).quantity, 3);
  assert.throws(() => quantityOffer(offer({ quantity: 1 }), unit), errorCode("offer_invalid_quantity"));
  assert.throws(() => quantityOffer(offer({ quantity: 2.5 }), unit), errorCode("offer_invalid_quantity"));
  assert.throws(() => quantityOffer(offer({ packPrice: Money.zero() }), unit), errorCode("offer_invalid_price"));
  assert.throws(() => quantityOffer(offer({ packPrice: Money.fromDecimal(21000) }), unit), errorCode("offer_not_cheaper"));
  assert.throws(() => quantityOffer(offer({ packsLeft: -1 }), unit), errorCode("offer_invalid_packs"));
  assert.equal(quantityOffer(offer({ packsLeft: 0 }), unit).packsLeft, 0, "an empty quota is allowed (sold out)");
  assert.throws(() => quantityOffer(offer({ endsOn: "2026-02-30" }), unit), errorCode("offer_invalid_end"));
  assert.throws(() => quantityOffer(offer({ endsOn: "31/12/2026" }), unit), errorCode("offer_invalid_end"));
});

test("the checkout applies the offer on the discounted unit price and records it on the line", () => {
  const plant: PlantForSale = {
    id: 1, price: Money.fromDecimal(8000), discountPercent: 10, stock: 10, enabled: true, visible: true,
    offer: { id: 4, quantity: 3, packPrice: Money.fromDecimal(18000), active: true, endsOn: null, packsLeft: null },
  };
  const order = priceOrder([{ plantId: 1, quantity: 4 }], new Map([[1, plant]]), "2026-12-12");
  // Unitario con 10%: $7.200. 1 pack $18.000 + 1 suelta $7.200.
  assert.equal(order.total.toNumber(), 25200);
  assert.equal(order.lines[0].unitPrice.toNumber(), 7200);
  assert.deepEqual(
    [order.lines[0].offer?.id, order.lines[0].offer?.packs, order.lines[0].offer?.discount.toNumber()],
    [4, 1, 3600],
  );
  const off = priceOrder([{ plantId: 1, quantity: 4 }], new Map([[1, { ...plant, offer: { ...plant.offer!, active: false } }]]), "2026-12-12");
  assert.equal(off.total.toNumber(), 28800);
  assert.equal(off.lines[0].offer, null);
});

test("store dates use the Argentina day, not UTC", () => {
  // 02:00 UTC del 13 son las 23:00 del 12 en Argentina.
  assert.equal(todayInStore(new Date("2026-12-13T02:00:00Z")), "2026-12-12");
});
