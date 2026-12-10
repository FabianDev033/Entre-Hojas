// Composition root: el único lugar que conoce las implementaciones concretas.
// Arma los adaptadores y se los pasa a los casos de uso por constructor.
import { randomUUID } from "node:crypto";
import { db } from "../shared/infrastructure/mysql/db.js";
import { MySqlUnitOfWork } from "../shared/infrastructure/mysql/mysql-unit-of-work.js";
import { PlaceOrder } from "../modules/orders/application/place-order.js";
import { createCheckoutRepositories } from "../modules/orders/infrastructure/mysql-checkout-repositories.js";

export const container = {
  placeOrder: new PlaceOrder(new MySqlUnitOfWork(db, createCheckoutRepositories), randomUUID),
};
