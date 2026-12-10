import { Router } from "express";
import { asyncHandler } from "../../../utils/async-handler.js";
import { parseId } from "../../../utils/request.js";
import { requireAuth } from "../../../middleware/require-auth.js";
import { container } from "../../../main/container.js";
import { parsePurchaseDate, parsePurchaseRequest, parsePurchaseVersion } from "./purchase.request.js";

const optionalDate = (value: unknown) => (value === undefined ? undefined : parsePurchaseDate(value));
const body = (value: unknown) => (value ?? {}) as Record<string, unknown>;

/** Rutas de /api/compras. Todas son del panel y piden sesión. */
export const purchasesRouter = Router();

purchasesRouter.use(requireAuth);

purchasesRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    const range = { from: optionalDate(request.query.desde), to: optionalDate(request.query.hasta) };
    response.json(await container.purchaseQueries.list(range));
  }),
);

purchasesRouter.post(
  "/",
  asyncHandler(async (request, response) => {
    response.status(201).json(await container.registerPurchase.execute(parsePurchaseRequest(request.body)));
  }),
);

purchasesRouter.get(
  "/:id",
  asyncHandler(async (request, response) => {
    response.json(await container.purchaseQueries.getById(parseId(request.params.id)));
  }),
);

purchasesRouter.patch(
  "/:id",
  asyncHandler(async (request, response) => {
    const id = parseId(request.params.id);
    const draft = parsePurchaseRequest(request.body);
    const version = parsePurchaseVersion(body(request.body).version);
    response.json(await container.editPurchase.execute(id, draft, version));
  }),
);

purchasesRouter.post(
  "/:id/anular",
  asyncHandler(async (request, response) => {
    const id = parseId(request.params.id);
    const version = parsePurchaseVersion(body(request.body).version);
    response.json(await container.voidPurchase.execute(id, version));
  }),
);
