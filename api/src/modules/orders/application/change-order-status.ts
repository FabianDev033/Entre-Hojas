import type { UnitOfWork } from "../../../shared/application/unit-of-work.js";
import {
  canChangeStatus,
  isOrderStatus,
  orderErrors,
  restoresStock,
  type OrderStatus,
} from "../domain/order.js";
import type { OrderQueries, OrderView } from "./order-queries.js";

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
 * Pedir el estado que ya tiene no cambia nada.
 */
export class ChangeOrderStatus {
  constructor(
    private readonly unitOfWork: OrderStatusUnitOfWork,
    private readonly queries: OrderQueries,
  ) {}

  async execute(id: number, status: unknown): Promise<OrderView> {
    if (!isOrderStatus(status)) throw orderErrors.invalidStatus();
    await this.unitOfWork.run(async ({ orders, stock }) => {
      const current = await orders.lockStatus(id);
      if (current === null) throw orderErrors.orderNotFound();
      if (current === status) return;
      if (!canChangeStatus(current, status)) throw orderErrors.invalidTransition(current, status);
      await orders.setStatus(id, status);
      if (restoresStock(status)) await stock.restoreForOrder(id);
    });
    return this.queries.getById(id);
  }
}
