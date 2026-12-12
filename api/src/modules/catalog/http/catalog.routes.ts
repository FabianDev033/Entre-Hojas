import { Router, type Request } from "express";
import { asyncHandler } from "../../../utils/async-handler.js";
import { HttpError } from "../../../utils/http-error.js";
import { parseId } from "../../../utils/request.js";
import { requireAuth } from "../../auth/http/require-auth.js";
import { container } from "../../../main/container.js";
import type { UploadedImage } from "../application/plant-commands.js";
import { parseFormData, parsePlantCreate, parsePlantEdit, parseVisible } from "./plant.request.js";
import { uploadImages } from "./upload-images.js";

const uploadedImages = (request: Request): UploadedImage[] =>
  ((request.files as Express.Multer.File[] | undefined) ?? []).map((file) => ({
    bytes: file.buffer,
    type: file.mimetype,
  }));

/** /api/plantas: lectura pública para la tienda. */
export const storefrontRouter = Router();

storefrontRouter.get(
  "/familia/:familia",
  asyncHandler(async (request, response) => {
    const family = request.params.familia;
    if (typeof family !== "string" || !family.trim()) {
      throw new HttpError(400, "familia must be a non-empty value.");
    }
    response.json(await container.catalogQueries.cardsByFamily(family));
  }),
);

storefrontRouter.get(
  "/:id",
  asyncHandler(async (request, response) => {
    response.json(await container.catalogQueries.getPublicById(parseId(request.params.id)));
  }),
);

/** /api/productos: administración del catálogo, con sesión. */
export const productsRouter = Router();

productsRouter.use(requireAuth);

productsRouter.get(
  "/inventario",
  asyncHandler(async (_request, response) => {
    response.json(await container.catalogQueries.inventory());
  }),
);

productsRouter.post(
  "/",
  uploadImages,
  asyncHandler(async (request, response) => {
    const { details, stock } = parsePlantCreate(parseFormData(request.body?.datos));
    response.status(201).json(await container.createPlant.execute(details, stock, uploadedImages(request)));
  }),
);

productsRouter.get(
  "/:id/edicion",
  asyncHandler(async (request, response) => {
    response.json(await container.catalogQueries.getForEdit(parseId(request.params.id)));
  }),
);

productsRouter.patch(
  "/:id/edicion",
  uploadImages,
  asyncHandler(async (request, response) => {
    const id = parseId(request.params.id);
    const { details, removedImageIds } = parsePlantEdit(parseFormData(request.body?.datos));
    response.json(await container.editPlant.execute(id, details, removedImageIds, uploadedImages(request)));
  }),
);

productsRouter.patch(
  "/:id/stock",
  asyncHandler(async (request, response) => {
    const amount = (request.body as Record<string, unknown> | undefined)?.cantidad;
    if (!Number.isSafeInteger(amount) || (amount as number) < 1) {
      throw new HttpError(400, "cantidad must be a positive integer.");
    }
    response.json(await container.addStock.execute(parseId(request.params.id), amount as number));
  }),
);

productsRouter.patch(
  "/:id/visibilidad",
  asyncHandler(async (request, response) => {
    const visible = parseVisible((request.body as Record<string, unknown> | undefined)?.visible);
    response.json(await container.setPlantVisibility.execute(parseId(request.params.id), visible));
  }),
);
