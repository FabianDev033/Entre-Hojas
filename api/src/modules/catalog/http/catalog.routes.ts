import { Router, type Request, type RequestHandler } from "express";
import { asyncHandler } from "../../../shared/http/async-handler.js";
import { HttpError } from "../../../shared/http/http-error.js";
import { parseId } from "../../../shared/http/request.js";
import type { CatalogQueries } from "../application/catalog-queries.js";
import type { PlantUploads, UploadedImage } from "../application/ports.js";
import type { AddStock, AddStocks, CreatePlant, EditPlant, SetPlantVisibility } from "../application/plant-commands.js";
import type { RemoveFamilyImage, SetFamilyImage } from "../application/family-commands.js";
import type { RemoveOffer, SaveOffer } from "../application/offer-commands.js";
import { parseFormData, parsePlantCreate, parsePlantEdit, parseStockAdditions, parseVisible } from "./plant.request.js";
import { uploadFamilyImage, uploadImages } from "./upload-images.js";
import { parseOffer } from "./offer.request.js";

export interface CatalogRouterDependencies {
  catalogQueries: CatalogQueries;
  createPlant: CreatePlant;
  editPlant: EditPlant;
  addStock: AddStock;
  addStocks: AddStocks;
  setPlantVisibility: SetPlantVisibility;
  setFamilyImage: SetFamilyImage;
  removeFamilyImage: RemoveFamilyImage;
  saveOffer: SaveOffer;
  removeOffer: RemoveOffer;
  requireAuth: RequestHandler;
}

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
export function createStorefrontRouter(deps: Pick<CatalogRouterDependencies, "catalogQueries">) {
  const storefrontRouter = Router();

  storefrontRouter.get(
    "/familia/:familia",
    asyncHandler(async (request, response) => {
      const family = request.params.familia;
      if (typeof family !== "string" || !family.trim()) {
        throw new HttpError(400, "familia must be a non-empty value.");
      }
      response.json(await deps.catalogQueries.cardsByFamily(family));
    }),
  );

  /** Categorías de la tienda: familias con plantas visibles y su imagen. */
  storefrontRouter.get(
    "/familias",
    asyncHandler(async (_request, response) => {
      response.json(await deps.catalogQueries.storeFamilies());
    }),
  );

  /** Oferta destacada para el hero; null si no hay ninguna disponible. */
  storefrontRouter.get(
    "/ofertas/destacada",
    asyncHandler(async (_request, response) => {
      response.json(await deps.catalogQueries.featuredOffer());
    }),
  );

  storefrontRouter.get(
    "/:id",
    asyncHandler(async (request, response) => {
      response.json(await deps.catalogQueries.getPublicById(parseId(request.params.id)));
    }),
  );

  return storefrontRouter;
}

/** /api/productos: administración del catálogo, con sesión. */
export function createProductsRouter(deps: CatalogRouterDependencies) {
  const productsRouter = Router();

  productsRouter.use(deps.requireAuth);

  productsRouter.get(
    "/inventario",
    asyncHandler(async (_request, response) => {
      response.json(await deps.catalogQueries.inventory());
    }),
  );

  productsRouter.get(
    "/ofertas",
    asyncHandler(async (_request, response) => {
      response.json(await deps.catalogQueries.offers());
    }),
  );

  productsRouter.get(
    "/familias",
    asyncHandler(async (_request, response) => {
      response.json(await deps.catalogQueries.adminFamilies());
    }),
  );

  productsRouter.put(
    "/familias/:familia/imagen",
    uploadFamilyImage,
    asyncHandler(async (request, response) => {
      const name = familyName(request);
      if (!request.file) throw new HttpError(400, "Elegí una imagen JPG, PNG o WebP.");
      response.json(await deps.setFamilyImage.execute(name, toUpload(request.file)));
    }),
  );

  productsRouter.delete(
    "/familias/:familia/imagen",
    asyncHandler(async (request, response) => {
      response.json(await deps.removeFamilyImage.execute(familyName(request)));
    }),
  );

  productsRouter.post(
    "/",
    uploadImages,
    asyncHandler(async (request, response) => {
      const { details, stock } = parsePlantCreate(parseFormData(request.body?.datos));
      response.status(201).json(await deps.createPlant.execute(details, stock, uploadedImages(request)));
    }),
  );

  productsRouter.get(
    "/:id/edicion",
    asyncHandler(async (request, response) => {
      response.json(await deps.catalogQueries.getForEdit(parseId(request.params.id)));
    }),
  );

  productsRouter.patch(
    "/:id/edicion",
    uploadImages,
    asyncHandler(async (request, response) => {
      const id = parseId(request.params.id);
      const { details, removedImageIds } = parsePlantEdit(parseFormData(request.body?.datos));
      response.json(await deps.editPlant.execute(id, details, removedImageIds, uploadedImages(request)));
    }),
  );

  /** Pantalla de stock: varios cambios juntos, todo o nada. */
  productsRouter.patch(
    "/stock",
    asyncHandler(async (request, response) => {
      response.json(await deps.addStocks.execute(parseStockAdditions(request.body)));
    }),
  );

  productsRouter.patch(
    "/:id/stock",
    asyncHandler(async (request, response) => {
      const amount = (request.body as Record<string, unknown> | undefined)?.cantidad;
      if (!Number.isSafeInteger(amount) || (amount as number) < 1) {
        throw new HttpError(400, "cantidad must be a positive integer.");
      }
      response.json(await deps.addStock.execute(parseId(request.params.id), amount as number));
    }),
  );

  productsRouter.patch(
    "/:id/visibilidad",
    asyncHandler(async (request, response) => {
      const visible = parseVisible((request.body as Record<string, unknown> | undefined)?.visible);
      response.json(await deps.setPlantVisibility.execute(parseId(request.params.id), visible));
    }),
  );

  productsRouter.put(
    "/:id/oferta",
    asyncHandler(async (request, response) => {
      response.json(await deps.saveOffer.execute(parseId(request.params.id), parseOffer(request.body)));
    }),
  );

  productsRouter.delete(
    "/:id/oferta",
    asyncHandler(async (request, response) => {
      response.json(await deps.removeOffer.execute(parseId(request.params.id)));
    }),
  );

  return productsRouter;
}
