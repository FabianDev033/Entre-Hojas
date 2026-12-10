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
import { MySqlPurchases } from "../modules/purchases/infrastructure/mysql-purchases.js";
import { PurchaseQueries } from "../modules/purchases/application/purchase-queries.js";
import { EditPurchase, RegisterPurchase, VoidPurchase } from "../modules/purchases/application/purchase-commands.js";
import { createPurchaseRepositories } from "../modules/purchases/infrastructure/mysql-purchase-repositories.js";

const orders = new MySqlOrders(db);
const orderQueries = new OrderQueries(orders);
const purchaseQueries = new PurchaseQueries(new MySqlPurchases(db));
const purchaseUnitOfWork = new MySqlUnitOfWork(db, createPurchaseRepositories);

export const container = {
  placeOrder: new PlaceOrder(new MySqlUnitOfWork(db, createCheckoutRepositories), randomUUID),
  orderQueries,
  changeOrderStatus: new ChangeOrderStatus(
    new MySqlUnitOfWork(db, createOrderStatusRepositories),
    orderQueries,
  ),
  purchaseQueries,
  registerPurchase: new RegisterPurchase(purchaseUnitOfWork, purchaseQueries),
  editPurchase: new EditPurchase(purchaseUnitOfWork, purchaseQueries),
  voidPurchase: new VoidPurchase(purchaseUnitOfWork, purchaseQueries),
};
