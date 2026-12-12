import type { Money } from "../../../shared/domain/money.js";
import type { UnitOfWork } from "../../../shared/application/unit-of-work.js";
import type { PaymentMethod, PlantForSale, PricedLine } from "../domain/order.js";
import type { OrderActor, OrderEvent } from "../domain/order-events.js";

export interface Customer {
  nombre: string;
  telefono?: string;
  direccion: string;
}

export interface NewOrder {
  customerId: number;
  total: Money;
  deliveryAddress: string;
  locationDetails?: string;
  latitude: number;
  longitude: number;
  paymentMethod: PaymentMethod;
  trackingCode: string;
  lines: PricedLine[];
}

/** Historial de la orden. Se escribe dentro de la transacción del cambio que registra. */
export interface OrderEventLog {
  record(event: OrderEvent, actor?: OrderActor): Promise<void>;
}

/**
 * Avisa lo que le pasó a una orden (al panel por SSE, más adelante al celular).
 * Se llama después del commit, así nunca se avisa un cambio que no quedó guardado.
 * No debe tirar: un aviso que falla no puede romper el checkout ni el cambio de estado.
 */
export interface OrderNotifier {
  publish(event: OrderEvent): void;
}

/** Repositorios que el checkout usa dentro de una misma transacción. */
export interface CheckoutRepositories {
  plants: {
    /** Devuelve las plantas pedidas (con su oferta) bloqueándolas hasta el fin de la transacción. */
    lockForSale(ids: number[]): Promise<PlantForSale[]>;
    decreaseStock(lines: PricedLine[]): Promise<void>;
    /** Descuenta del cupo de cada oferta los packs vendidos (las ofertas sin cupo no cambian). */
    consumeOffers(lines: PricedLine[]): Promise<void>;
  };
  customers: {
    create(customer: Customer): Promise<number>;
  };
  orders: {
    create(order: NewOrder): Promise<number>;
  };
  events: OrderEventLog;
}

export type CheckoutUnitOfWork = UnitOfWork<CheckoutRepositories>;
