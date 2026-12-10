import { createCrudController } from "./crud.controller.js";
import ordenService from "../services/orden.service.js";
import { checkout } from "../modules/orders/http/checkout.handler.js";
import { asyncHandler } from "../utils/async-handler.js";
import { HttpError } from "../utils/http-error.js";
import { parseId } from "../utils/request.js";
const trackingCodePattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const crudController = createCrudController(
  ordenService,
  ["fecha", "estado", "total", "clientes_id"],
  ["total", "clientes_id"],
);
export default {
  ...crudController,
  checkout,
  updateStatus: asyncHandler(async (request, response) => {
    const { estado } = request.body as Record<string, unknown>;
    if (typeof estado !== "string") {
      throw new HttpError(400, "estado must be a string.");
    }

    response.json(
      await ordenService.updateStatus(parseId(request.params.id), estado),
    );
  }),
  /** * GET /orders * * Devuelve las órdenes con toda la información * necesaria para el frontend. */ findAll:
    asyncHandler(async (_request, response) => {
      response.json(await ordenService.findAllWithDetails());
    }),
  findByTrackingCode: asyncHandler(async (request, response) => {
    const code = request.params.codigo;
    // Un código mal formado responde igual que uno inexistente.
    if (typeof code !== "string" || !trackingCodePattern.test(code)) {
      throw new HttpError(404, "Order not found.");
    }
    response.json(await ordenService.findByTrackingCode(code));
  }),
  findOrderDetailById: asyncHandler(async (request, response) => {
    response.json(
      await ordenService.findOrderDetailById(parseId(request.params.id)),
    );
  }),
};
