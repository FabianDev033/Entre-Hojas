import type { Money } from "../../../shared/domain/money.js";
import type { UnitOfWork } from "../../../shared/application/unit-of-work.js";
import type { PaymentMethod, PlantForSale, PricedLine } from "../domain/order.js";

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

/** Repositorios que el checkout usa dentro de una misma transacción. */
export interface CheckoutRepositories {
  plants: {
    /** Devuelve las plantas pedidas bloqueándolas hasta el fin de la transacción. */
    lockForSale(ids: number[]): Promise<PlantForSale[]>;
    decreaseStock(lines: PricedLine[]): Promise<void>;
  };
  customers: {
    create(customer: Customer): Promise<number>;
  };
  orders: {
    create(order: NewOrder): Promise<number>;
  };
}

export type CheckoutUnitOfWork = UnitOfWork<CheckoutRepositories>;
