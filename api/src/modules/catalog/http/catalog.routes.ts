import { Router, type Request } from "express";
import { asyncHandler } from "../../../utils/async-handler.js";
import { HttpError } from "../../../utils/http-error.js";
import { parseId } from "../../../utils/request.js";
import { requireAuth } from "../../auth/http/require-auth.js";
import { container } from "../../../main/container.js";
import type { PlantUploads, UploadedImage } from "../application/plant-commands.js";
import { parseFormData, parsePlantCreate, parsePlantEdit, parseStockAdditions, parseVisible } from "./plant.request.js";
import { uploadFamilyImage, uploadImages } from "./upload-images.js";
import { parseOffer } from "./offer.request.js";

const toUpload = (file: Express.Multer.File): UploadedImage => ({ bytes: file.buffer, type: file.mimetype });

const uploadedImages = (request: Request): PlantUploads => {
  const files = (request.files as Record<string, Express.Multer.File[]> | undefined) ?? {};
  const [thumbnail] = files.miniatura ?? [];
  return { gallery: (files.imagenes ?? []).map(toUpload), thumbnail: thumbnail ? toUpload(thumbnail) : null };
};

const familyName = (request: Request): string => {
  const name = request.params.familia;
  if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
    throw new HttpError(400, "familia must be a non-empty value.");
  }
  return name.trim();
};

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

/** Categorías de la tienda: familias con plantas visibles y su imagen. */
storefrontRouter.get(
  "/familias",
  asyncHandler(async (_request, response) => {
    response.json(await container.catalogQueries.storeFamilies());
  }),
);

/** Oferta destacada para el hero; null si no hay ninguna disponible. */
storefrontRouter.get(
  "/ofertas/destacada",
  asyncHandler(async (_request, response) => {
    response.json(await container.catalogQueries.featuredOffer());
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

productsRouter.get(
  "/ofertas",
  asyncHandler(async (_request, response) => {
    response.json(await container.catalogQueries.offers());
  }),
);

productsRouter.get(
  "/familias",
  asyncHandler(async (_request, response) => {
    response.json(await container.catalogQueries.adminFamilies());
  }),
);

productsRouter.put(
  "/familias/:familia/imagen",
  uploadFamilyImage,
  asyncHandler(async (request, response) => {
    const name = familyName(request);
    if (!request.file) throw new HttpError(400, "Elegí una imagen JPG, PNG o WebP.");
    response.json(await container.setFamilyImage.execute(name, toUpload(request.file)));
  }),
);

productsRouter.delete(
  "/familias/:familia/imagen",
  asyncHandler(async (request, response) => {
    response.json(await container.removeFamilyImage.execute(familyName(request)));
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

/** Pantalla de stock: varios cambios juntos, todo o nada. */
productsRouter.patch(
  "/stock",
  asyncHandler(async (request, response) => {
    response.json(await container.addStocks.execute(parseStockAdditions(request.body)));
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

productsRouter.put(
  "/:id/oferta",
  asyncHandler(async (request, response) => {
    response.json(await container.saveOffer.execute(parseId(request.params.id), parseOffer(request.body)));
  }),
);

productsRouter.delete(
  "/:id/oferta",
  asyncHandler(async (request, response) => {
    response.json(await container.removeOffer.execute(parseId(request.params.id)));
  }),
);
