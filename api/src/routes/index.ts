import { Router } from "express";
import { authRouter } from "../modules/auth/http/auth.routes.js";
import { ordersRouter } from "../modules/orders/http/orders.routes.js";
import { purchasesRouter } from "../modules/purchases/http/purchases.routes.js";
import { productsRouter, storefrontRouter } from "../modules/catalog/http/catalog.routes.js";
import { dashboardRouter } from "../modules/statistics/http/dashboard.routes.js";
import { pushRouter } from "../modules/notifications/http/push.routes.js";
import { requireAuth } from "../modules/auth/http/require-auth.js";

/** Cada módulo maneja su propia autenticación. */
const router = Router();
router.use("/auth", authRouter);
router.use("/ordenes", ordersRouter);
router.use("/compras", purchasesRouter);
router.use("/plantas", storefrontRouter);
router.use("/productos", productsRouter);
router.use("/dashboard", dashboardRouter);
router.use("/push", pushRouter);
// Lo que no matchea: sin sesión responde 401 (no revela qué rutas existen); con sesión, 404.
router.use(requireAuth);

export default router;
