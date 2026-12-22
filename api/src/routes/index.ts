import { Router } from "express";
import type { Container } from "../main/container.js";
import { createRequireAuth } from "../modules/auth/http/require-auth.js";
import { createAuthRouter } from "../modules/auth/http/auth.routes.js";
import { createOrdersRouter } from "../modules/orders/http/orders.routes.js";
import { createPurchasesRouter } from "../modules/purchases/http/purchases.routes.js";
import { createProductsRouter, createStorefrontRouter } from "../modules/catalog/http/catalog.routes.js";
import { createComboAdminRouter, createComboStorefrontRouter } from "../modules/catalog/http/combos.routes.js";
import { createDashboardRouter } from "../modules/statistics/http/dashboard.routes.js";
import { createPushRouter } from "../modules/notifications/http/push.routes.js";

/** Arma las rutas de /api con los casos de uso que recibe. Cada módulo maneja su propia autenticación. */
export function createRoutes(deps: Container) {
  const requireAuth = createRequireAuth(deps.sessions);
  const router = Router();
  router.use("/auth", createAuthRouter({ ...deps, requireAuth }));
  router.use("/ordenes", createOrdersRouter({ ...deps, requireAuth }));
  router.use("/compras", createPurchasesRouter({ ...deps, requireAuth }));
  router.use("/plantas", createStorefrontRouter(deps));
  router.use("/combos", createComboStorefrontRouter(deps));
  // Antes que /productos: sus rutas /:id no deben atrapar /combos.
  router.use("/productos/combos", createComboAdminRouter({ ...deps, requireAuth }));
  router.use("/productos", createProductsRouter({ ...deps, requireAuth }));
  router.use("/dashboard", createDashboardRouter({ ...deps, requireAuth }));
  router.use("/push", createPushRouter({ ...deps, requireAuth }));
  // Lo que no matchea: sin sesión responde 401 (no revela qué rutas existen); con sesión, 404.
  router.use(requireAuth);
  return router;
}
