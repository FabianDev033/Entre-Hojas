import assert from "node:assert/strict";
import { test } from "node:test";
import { Money } from "../../src/shared/domain/money.js";

test("money keeps cents exact when adding decimals", () => {
  const total = Money.fromDecimal(0.1).add(Money.fromDecimal(0.2));
  assert.equal(total.cents, 30);
  assert.equal(total.toNumber(), 0.3);
});

test("money reads MySQL decimals as text or number", () => {
  assert.equal(Money.fromDecimal("7000.00").cents, 700000);
  assert.equal(Money.fromDecimal(6650).cents, 665000);
});

test("percentage discounts round to the cent and stay within 0-100", () => {
  assert.equal(Money.fromDecimal(7000).discount(5).toNumber(), 6650);
  assert.equal(Money.fromDecimal(99.99).discount(33).cents, 6699);
  assert.equal(Money.fromDecimal(100).discount(-10).toNumber(), 100);
  assert.equal(Money.fromDecimal(100).discount(150).toNumber(), 0);
});

test("decimal strings match DECIMAL(10,2) columns", () => {
  assert.equal(Money.fromCents(665000).toDecimalString(), "6650.00");
  assert.equal(Money.fromCents(5).toDecimalString(), "0.05");
  assert.equal(Money.fromCents(-150).toDecimalString(), "-1.50");
});
