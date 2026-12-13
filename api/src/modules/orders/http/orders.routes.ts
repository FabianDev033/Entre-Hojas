import { Router } from "express";
import { asyncHandler } from "../../../utils/async-handler.js";
import { parseId } from "../../../utils/request.js";
import { requireAuth } from "../../auth/http/require-auth.js";
import { container } from "../../../main/container.js";
import { orderErrors } from "../domain/order.js";
import { checkout } from "./checkout.handler.js";
import { createOrderEventsHandler } from "./order-events.handler.js";
import { rateLimit } from "../../../shared/http/rate-limit.js";

const trackingCodePattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Rutas de /api/ordenes. Checkout y seguimiento son públicos; el resto pide sesión. */
export const ordersRouter = Router();

// El checkout es público y descuenta stock al pedir: el límite evita que alguien
// "reserve" todo el catálogo con pedidos falsos. 10 cada 15 minutos sobra para un cliente.
ordersRouter.post(
  "/checkout",
  rateLimit({
    limit: 10,
    windowMs: 15 * 60 * 1000,
    message: "Hiciste muchos pedidos seguidos. Esperá unos minutos y volvé a intentar.",
  }),
  checkout,
);

ordersRouter.get(
  "/seguimiento/:codigo",
  asyncHandler(async (request, response) => {
    const code = request.params.codigo;
    // Un código mal formado responde igual que uno inexistente, sin consultar la base.
    if (typeof code !== "string" || !trackingCodePattern.test(code)) throw orderErrors.orderNotFound();
    response.json(await container.orderQueries.getByTrackingCode(code));
  }),
);

ordersRouter.use(requireAuth);

// Antes de "/:id" para que "eventos" no se lea como un id.
ordersRouter.get("/eventos", createOrderEventsHandler(container.orderEvents));

ordersRouter.get(
  "/",
  asyncHandler(async (_request, response) => {
    response.json(await container.orderQueries.list());
  }),
);

ordersRouter.get(
  "/:id",
  asyncHandler(async (request, response) => {
    response.json(await container.orderQueries.getById(parseId(request.params.id)));
  }),
);

ordersRouter.get(
  "/:id/historial",
  asyncHandler(async (request, response) => {
    response.json(await container.orderQueries.getHistory(parseId(request.params.id)));
  }),
);

ordersRouter.patch(
  "/:id/estado",
  asyncHandler(async (request, response) => {
    const { estado } = (request.body ?? {}) as Record<string, unknown>;
    const admin = response.locals.adminUser;
    response.json(
      await container.changeOrderStatus.execute(
        parseId(request.params.id),
        estado,
        admin ? { userId: admin.id } : undefined,
      ),
    );
  }),
);
