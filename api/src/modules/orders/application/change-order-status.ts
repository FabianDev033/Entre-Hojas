import { isOrderStatus, orderErrors, type OrderStatus } from "../domain/order.js";
import type { OrderQueries, OrderView } from "./order-queries.js";

export interface OrderStatusRepository {
  /** Devuelve false si la orden no existe. */
  setStatus(id: number, status: OrderStatus): Promise<boolean>;
}

/**
 * Cambia el estado de una orden. Por ahora se permite pasar de cualquier estado
 * a cualquier otro, como antes; las transiciones válidas son una decisión pendiente.
 */
export class ChangeOrderStatus {
  constructor(
    private readonly repository: OrderStatusRepository,
    private readonly queries: OrderQueries,
  ) {}

  async execute(id: number, status: unknown): Promise<OrderView> {
    if (!isOrderStatus(status)) throw orderErrors.invalidStatus();
    if (!(await this.repository.setStatus(id, status))) throw orderErrors.orderNotFound();
    return this.queries.getById(id);
  }
}
