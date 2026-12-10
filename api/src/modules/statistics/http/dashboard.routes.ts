import { Router } from "express";
import { asyncHandler } from "../../../utils/async-handler.js";
import { requireAuth } from "../../../middleware/require-auth.js";
import { container } from "../../../main/container.js";

/** /api/dashboard: estadísticas del panel, con sesión. */
export const dashboardRouter = Router();

dashboardRouter.use(requireAuth);

dashboardRouter.get(
  "/",
  asyncHandler(async (_request, response) => {
    response.json(await container.getDashboard.execute());
  }),
);
