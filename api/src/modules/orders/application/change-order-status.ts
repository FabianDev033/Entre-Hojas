import type { UnitOfWork } from "../../../shared/application/unit-of-work.js";
import {
  canChangeStatus,
  orderErrors,
  restoresStock,
  type OrderStatus,
} from "../domain/order.js";
import { orderStatusChanged, type OrderEvent } from "../domain/order-events.js";
import type { OrderQueries, OrderView } from "./order-queries.js";
import type { OrderNotifier } from "./ports.js";

/** Repositorios que el cambio de estado usa dentro de una misma transacción. */
export interface OrderStatusRepositories {
  orders: {
    /** Estado actual, bloqueando la orden hasta el fin de la transacción; null si no existe. */
    lockStatus(id: number): Promise<OrderStatus | null>;
    setStatus(id: number, status: OrderStatus): Promise<void>;
  };
  stock: {
    /** Devuelve al stock las unidades de cada ítem de la orden. */
    restoreForOrder(orderId: number): Promise<void>;
  };
}

export type OrderStatusUnitOfWork = UnitOfWork<OrderStatusRepositories>;

/**
 * Cambia el estado de una orden respetando el flujo del dominio. Si se cancela,
 * el stock vuelve en la misma transacción: o pasan las dos cosas o ninguna.
 * Pedir el estado que ya tiene no cambia nada (ni deja evento). Cada cambio
 * se avisa después del commit.
 */
export class ChangeOrderStatus {
  constructor(
    private readonly unitOfWork: OrderStatusUnitOfWork,
    private readonly queries: OrderQueries,
    private readonly notifier: OrderNotifier,
  ) {}

  async execute(id: number, status: OrderStatus): Promise<OrderView> {
    const event = await this.unitOfWork.run(async ({ orders, stock }): Promise<OrderEvent | null> => {
      const current = await orders.lockStatus(id);
      if (current === null) throw orderErrors.orderNotFound();
      if (current === status) return null;
      if (!canChangeStatus(current, status)) throw orderErrors.invalidTransition(current, status);
      await orders.setStatus(id, status);
      if (restoresStock(status)) await stock.restoreForOrder(id);
      return orderStatusChanged(id, current, status);
    });
    if (event) this.notifier.publish(event);
    return this.queries.getById(id);
  }
}
