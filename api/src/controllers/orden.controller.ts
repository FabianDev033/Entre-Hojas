import { createCrudController } from "./crud.controller.js";
import ordenService from "../services/orden.service.js";
import { paymentMethods, type PaymentMethod } from "../models/orden.model.js";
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
  checkout: asyncHandler(async (request, response) => {
    const { items, customer, paymentMethod } = request.body as Record<string, unknown>;
    if (!Array.isArray(items) || items.length === 0) {
      throw new HttpError(400, "items must be a non-empty array.");
    }
    if (!customer || typeof customer !== "object") {
      throw new HttpError(400, "customer is required.");
    }
    const contact = customer as Record<string, unknown>;
    if (
      typeof contact.nombre !== "string" ||
      !contact.nombre.trim() ||
      typeof contact.direccion !== "string" ||
      !contact.direccion.trim()
    ) {
      throw new HttpError(400, "customer nombre and direccion are required.");
    }
    if (
      contact.telefono !== undefined &&
      typeof contact.telefono !== "string"
    ) {
      throw new HttpError(400, "customer telefono must be a string.");
    }
    if (
      contact.detalleUbicacion !== undefined &&
      typeof contact.detalleUbicacion !== "string"
    ) {
      throw new HttpError(400, "customer detalleUbicacion must be a string.");
    }
    if (
      typeof contact.latitude !== "number" ||
      !Number.isFinite(contact.latitude) ||
      contact.latitude < -90 ||
      contact.latitude > 90 ||
      typeof contact.longitude !== "number" ||
      !Number.isFinite(contact.longitude) ||
      contact.longitude < -180 ||
      contact.longitude > 180
    ) {
      throw new HttpError(400, "customer latitude and longitude must be valid coordinates.");
    }
    if (
      typeof paymentMethod !== "string" ||
      !paymentMethods.includes(paymentMethod as PaymentMethod)
    ) {
      throw new HttpError(400, "paymentMethod is invalid.");
    }
    const parsedItems = items.map((item) => {
      if (!item || typeof item !== "object") {
        throw new HttpError(400, "Each item must be an object.");
      }
      const value = item as Record<string, unknown>;
      if (
        !Number.isInteger(value.plantId) ||
        (value.plantId as number) < 1 ||
        !Number.isInteger(value.quantity) ||
        (value.quantity as number) < 1
      ) {
        throw new HttpError(
          400,
          "Each item requires a positive integer plantId and quantity.",
        );
      }
      return {
        plantId: value.plantId as number,
        quantity: value.quantity as number,
      };
    });
    response
      .status(201)
      .json(
        await ordenService.checkout({
          items: parsedItems,
          customer: {
            nombre: contact.nombre.trim(),
            direccion: contact.direccion.trim(),
            telefono: contact.telefono?.trim() || undefined,
            detalleUbicacion: contact.detalleUbicacion?.trim() || undefined,
            latitude: contact.latitude,
            longitude: contact.longitude,
          },
          paymentMethod: paymentMethod as PaymentMethod,
        }),
      );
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
