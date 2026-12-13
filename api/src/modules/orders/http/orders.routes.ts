import { Router, type RequestHandler } from "express";
import { asyncHandler } from "../../../shared/http/async-handler.js";
import { parseId } from "../../../shared/http/request.js";
import { rateLimit } from "../../../shared/http/rate-limit.js";
import { isOrderStatus, orderErrors } from "../domain/order.js";
import type { PlaceOrder } from "../application/place-order.js";
import type { OrderQueries } from "../application/order-queries.js";
import type { ChangeOrderStatus } from "../application/change-order-status.js";
import { parseCheckoutRequest } from "./checkout.request.js";
import { createOrderEventsHandler, type OrderEventSource } from "./order-events.handler.js";

const trackingCodePattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export interface OrdersRouterDependencies {
  placeOrder: PlaceOrder;
  orderQueries: OrderQueries;
  changeOrderStatus: ChangeOrderStatus;
  orderEvents: OrderEventSource;
  requireAuth: RequestHandler;
}

/** Rutas de /api/ordenes. Checkout y seguimiento son públicos; el resto pide sesión. */
export function createOrdersRouter({ placeOrder, orderQueries, changeOrderStatus, orderEvents, requireAuth }: OrdersRouterDependencies) {
  const router = Router();

  // El checkout es público y descuenta stock al pedir: el límite evita que alguien
  // "reserve" todo el catálogo con pedidos falsos. 10 cada 15 minutos sobra para un cliente.
  router.post(
    "/checkout",
    rateLimit({
      limit: 10,
      windowMs: 15 * 60 * 1000,
      message: "Hiciste muchos pedidos seguidos. Esperá unos minutos y volvé a intentar.",
    }),
    asyncHandler(async (request, response) => {
      response.status(201).json(await placeOrder.execute(parseCheckoutRequest(request.body)));
    }),
  );

  router.get(
    "/seguimiento/:codigo",
    asyncHandler(async (request, response) => {
      const code = request.params.codigo;
      // Un código mal formado responde igual que uno inexistente, sin consultar la base.
      if (typeof code !== "string" || !trackingCodePattern.test(code)) throw orderErrors.orderNotFound();
      response.json(await orderQueries.getByTrackingCode(code));
    }),
  );

  router.use(requireAuth);

  // Antes de "/:id" para que "eventos" no se lea como un id.
  router.get("/eventos", createOrderEventsHandler(orderEvents));

  router.get(
    "/",
    asyncHandler(async (_request, response) => {
      response.json(await orderQueries.list());
    }),
  );

  router.get(
    "/:id",
    asyncHandler(async (request, response) => {
      response.json(await orderQueries.getById(parseId(request.params.id)));
    }),
  );

  router.get(
    "/:id/historial",
    asyncHandler(async (request, response) => {
      response.json(await orderQueries.getHistory(parseId(request.params.id)));
    }),
  );

  router.patch(
    "/:id/estado",
    asyncHandler(async (request, response) => {
      const id = parseId(request.params.id);
      const { estado } = (request.body ?? {}) as Record<string, unknown>;
      if (!isOrderStatus(estado)) throw orderErrors.invalidStatus();
      const admin = response.locals.adminUser;
      response.json(await changeOrderStatus.execute(id, estado, admin ? { userId: admin.id } : undefined));
    }),
  );

  return router;
}
