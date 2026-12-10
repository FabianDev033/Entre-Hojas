import ordenModel, {
  type Orden,
  orderStatuses,
  type OrderStatus,
} from "../models/orden.model.js";
import { BaseService } from "./base.service.js";
import { HttpError } from "../utils/http-error.js";
class OrdenService extends BaseService<Orden> {
  async updateStatus(id: number, estado: string) {
    if (!orderStatuses.includes(estado as OrderStatus)) {
      throw new HttpError(400, "Invalid order status.");
    }

    const order = await ordenModel.updateStatus(id, estado as OrderStatus);
    if (!order) {
      throw new HttpError(404, "Order not found.");
    }
    return order;
  }

  async findAllWithDetails() {
    return ordenModel.findAllWithDetails();
  }
  async findByTrackingCode(code: string) {
    const order = await ordenModel.findByTrackingCode(code);
    if (!order) {
      throw new HttpError(404, "Order not found.");
    }
    return order;
  }
  async findOrderDetailById(id: number) {
    const order = await ordenModel.findOrderDetailById(id);
    if (!order) {
      throw new HttpError(404, "Order not found.");
    }
    return order;
  }
}
export default new OrdenService(ordenModel);
