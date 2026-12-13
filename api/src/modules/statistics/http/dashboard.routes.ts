import { Router, type RequestHandler } from "express";
import { asyncHandler } from "../../../shared/http/async-handler.js";
import type { GetDashboard } from "../application/dashboard.js";

/** /api/dashboard: estadísticas del panel, con sesión. */
export function createDashboardRouter(deps: { getDashboard: GetDashboard; requireAuth: RequestHandler }) {
  const dashboardRouter = Router();

  dashboardRouter.use(deps.requireAuth);

  dashboardRouter.get(
    "/",
    asyncHandler(async (_request, response) => {
      response.json(await deps.getDashboard.execute());
    }),
  );

  return dashboardRouter;
}
