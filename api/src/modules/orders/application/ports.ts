import type { Money } from "../../../shared/domain/money.js";
import type { UnitOfWork } from "../../../shared/application/unit-of-work.js";
import type { ComboForSale, OrderLine, PaymentMethod, PlantForSale, PricedComboLine, PricedLine } from "../domain/order.js";
import type { OrderEvent } from "../domain/order-events.js";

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
  /** Pin del mapa. Opcional: en barrios sin nombres de calle la dirección es solo texto. */
  latitude?: number;
  longitude?: number;
  paymentMethod: PaymentMethod;
  trackingCode: string;
  lines: PricedLine[];
  combos: PricedComboLine[];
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
    /** Descuenta las unidades vendidas (sueltas y de combos, ya sumadas por planta). */
    decreaseStock(lines: OrderLine[]): Promise<void>;
    /** Descuenta del cupo de cada oferta los packs vendidos (las ofertas sin cupo no cambian). */
    consumeOffers(lines: PricedLine[]): Promise<void>;
  };
  combos: {
    /**
     * Devuelve los combos pedidos con sus plantas, bloqueándolos hasta el fin de la
     * transacción (dos checkouts no gastan el mismo cupo). Se bloquean antes que las plantas.
     */
    lockForSale(ids: number[]): Promise<ComboForSale[]>;
    /** Descuenta del cupo los combos vendidos (los combos sin cupo no cambian). */
    consumeCupos(lines: PricedComboLine[]): Promise<void>;
  };
  customers: {
    create(customer: Customer): Promise<number>;
  };
  orders: {
    findIdByTrackingCode(trackingCode: string): Promise<number | null>;
    create(order: NewOrder): Promise<number>;
  };
}

export type CheckoutUnitOfWork = UnitOfWork<CheckoutRepositories>;
