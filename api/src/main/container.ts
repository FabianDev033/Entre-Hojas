// Composition root: el único lugar que conoce las implementaciones concretas.
// Arma los adaptadores y se los pasa a los casos de uso por constructor.
import { randomUUID } from "node:crypto";
import { db } from "../shared/infrastructure/mysql/db.js";
import { MySqlUnitOfWork } from "../shared/infrastructure/mysql/mysql-unit-of-work.js";
import { PlaceOrder } from "../modules/orders/application/place-order.js";
import { createCheckoutRepositories } from "../modules/orders/infrastructure/mysql-checkout-repositories.js";
import { MySqlOrders } from "../modules/orders/infrastructure/mysql-orders.js";
import { OrderQueries } from "../modules/orders/application/order-queries.js";
import { ChangeOrderStatus } from "../modules/orders/application/change-order-status.js";
import { createOrderStatusRepositories } from "../modules/orders/infrastructure/mysql-order-status-repositories.js";

const orders = new MySqlOrders(db);
const orderQueries = new OrderQueries(orders);

export const container = {
  placeOrder: new PlaceOrder(new MySqlUnitOfWork(db, createCheckoutRepositories), randomUUID),
  orderQueries,
  changeOrderStatus: new ChangeOrderStatus(
    new MySqlUnitOfWork(db, createOrderStatusRepositories),
    orderQueries,
  ),
};
