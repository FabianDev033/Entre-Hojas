import { Router, type RequestHandler } from "express";
import { asyncHandler } from "../../../shared/http/async-handler.js";
import { parseId } from "../../../shared/http/request.js";
import type { PurchaseQueries } from "../application/purchase-queries.js";
import type { EditPurchase, RegisterPurchase, VoidPurchase } from "../application/purchase-commands.js";
import { parsePurchaseDate, parsePurchaseRequest, parsePurchaseVersion } from "./purchase.request.js";

const optionalDate = (value: unknown) => (value === undefined ? undefined : parsePurchaseDate(value));
const body = (value: unknown) => (value ?? {}) as Record<string, unknown>;

/** Rutas de /api/compras. Todas son del panel y piden sesión. */
export interface PurchasesRouterDependencies {
  purchaseQueries: PurchaseQueries;
  registerPurchase: RegisterPurchase;
  editPurchase: EditPurchase;
  voidPurchase: VoidPurchase;
  requireAuth: RequestHandler;
}

export function createPurchasesRouter(deps: PurchasesRouterDependencies) {
  const purchasesRouter = Router();

  purchasesRouter.use(deps.requireAuth);

  purchasesRouter.get(
    "/",
    asyncHandler(async (request, response) => {
      const range = { from: optionalDate(request.query.desde), to: optionalDate(request.query.hasta) };
      response.json(await deps.purchaseQueries.list(range));
    }),
  );

  purchasesRouter.post(
    "/",
    asyncHandler(async (request, response) => {
      response.status(201).json(await deps.registerPurchase.execute(parsePurchaseRequest(request.body)));
    }),
  );

  purchasesRouter.get(
    "/:id",
    asyncHandler(async (request, response) => {
      response.json(await deps.purchaseQueries.getById(parseId(request.params.id)));
    }),
  );

  purchasesRouter.patch(
    "/:id",
    asyncHandler(async (request, response) => {
      const id = parseId(request.params.id);
      const draft = parsePurchaseRequest(request.body);
      const version = parsePurchaseVersion(body(request.body).version);
      response.json(await deps.editPurchase.execute(id, draft, version));
    }),
  );

  purchasesRouter.post(
    "/:id/anular",
    asyncHandler(async (request, response) => {
      const id = parseId(request.params.id);
      const version = parsePurchaseVersion(body(request.body).version);
      response.json(await deps.voidPurchase.execute(id, version));
    }),
  );

  return purchasesRouter;
}
