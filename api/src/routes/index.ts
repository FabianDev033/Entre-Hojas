import { Router } from "express";
import authController from "../controllers/auth.controller.js";
import clienteController from "../controllers/cliente.controller.js";
import dashboardController from "../controllers/dashboard.controller.js";
import { requireAuth } from "../middleware/require-auth.js";
import { createCrudRouter } from "./crud.routes.js";
import { ordersRouter } from "../modules/orders/http/orders.routes.js";
import { purchasesRouter } from "../modules/purchases/http/purchases.routes.js";
import { productsRouter, storefrontRouter } from "../modules/catalog/http/catalog.routes.js";

const router = Router();
// Módulos migrados a puertos y adaptadores: cada uno maneja su auth.
router.use("/ordenes", ordersRouter);
router.use("/compras", purchasesRouter);
router.use("/plantas", storefrontRouter);
router.use("/productos", productsRouter);

router.post("/auth/login", authController.login);
router.post("/auth/logout", authController.logout);
router.get("/auth/me", authController.me);

router.use(requireAuth);
router.get("/dashboard", dashboardController.getDashboard);
router.use("/clientes", createCrudRouter(clienteController));

export default router;
