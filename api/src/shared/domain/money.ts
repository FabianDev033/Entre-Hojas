/**
 * Monto en pesos guardado como centavos enteros, para no acumular errores de
 * punto flotante al sumar precios. Inmutable.
 */
export class Money {
  private constructor(readonly cents: number) {}

  static fromCents(cents: number): Money {
    if (!Number.isSafeInteger(cents)) throw new RangeError(`Invalid cents: ${cents}`);
    return new Money(cents);
  }

  /** Acepta lo que devuelve MySQL para un DECIMAL: número o texto como "7000.00". */
  static fromDecimal(value: number | string): Money {
    const amount = typeof value === "string" ? Number(value) : value;
    if (!Number.isFinite(amount)) throw new RangeError(`Invalid amount: ${value}`);
    return new Money(Math.round(amount * 100));
  }

  static zero(): Money {
    return new Money(0);
  }

  add(other: Money): Money {
    return Money.fromCents(this.cents + other.cents);
  }

  subtract(other: Money): Money {
    return Money.fromCents(this.cents - other.cents);
  }

  times(quantity: number): Money {
    return Money.fromCents(this.cents * quantity);
  }

  /** Aplica un descuento porcentual entero (0 a 100), redondeando al centavo. */
  discount(percent: number): Money {
    const bounded = Math.min(100, Math.max(0, percent));
    return Money.fromCents(Math.round((this.cents * (100 - bounded)) / 100));
  }

  toNumber(): number {
    return this.cents / 100;
  }

  /** Formato para columnas DECIMAL(10,2). */
  toDecimalString(): string {
    const sign = this.cents < 0 ? "-" : "";
    const absolute = Math.abs(this.cents);
    return `${sign}${Math.trunc(absolute / 100)}.${String(absolute % 100).padStart(2, "0")}`;
  }
}
