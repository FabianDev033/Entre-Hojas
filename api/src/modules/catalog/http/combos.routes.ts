import { Router, type Request, type RequestHandler } from "express";
import { asyncHandler } from "../../../shared/http/async-handler.js";
import { HttpError } from "../../../shared/http/http-error.js";
import { parseId } from "../../../shared/http/request.js";
import type { ComboQueries } from "../application/combo-queries.js";
import type { CreateCombo, DeleteCombo, EditCombo, SetComboVisibility } from "../application/combo-commands.js";
import type { PlantUploads, UploadedImage } from "../application/ports.js";
import { parseComboForm } from "./combo.request.js";
import { parseFormData, parseVisible } from "./plant.request.js";
import { uploadImages } from "./upload-images.js";

export interface CombosRouterDependencies {
  comboQueries: ComboQueries;
  createCombo: CreateCombo;
  editCombo: EditCombo;
  setComboVisibility: SetComboVisibility;
  deleteCombo: DeleteCombo;
  requireAuth: RequestHandler;
}

const toUpload = (file: Express.Multer.File): UploadedImage => ({ bytes: file.buffer, type: file.mimetype });

/** Mismo formulario que las plantas: `imagenes` = galería, `miniatura` = portada personalizada. */
const uploadedImages = (request: Request): PlantUploads => {
  const files = (request.files as Record<string, Express.Multer.File[]> | undefined) ?? {};
  const [cover] = files.miniatura ?? [];
  return { gallery: (files.imagenes ?? []).map(toUpload), thumbnail: cover ? toUpload(cover) : null };
};

/** /api/combos: lectura pública para la tienda. */
export function createComboStorefrontRouter(deps: Pick<CombosRouterDependencies, "comboQueries">) {
  const router = Router();

  router.get(
    "/",
    asyncHandler(async (_request, response) => {
      response.json(await deps.comboQueries.storeCards());
    }),
  );

  /** Combos destacados para el carrusel del hero (a la venta y con stock). */
  router.get(
    "/destacados",
    asyncHandler(async (_request, response) => {
      response.json(await deps.comboQueries.featured());
    }),
  );

  router.get(
    "/:id",
    asyncHandler(async (request, response) => {
      response.json(await deps.comboQueries.getPublicById(parseId(request.params.id)));
    }),
  );

  return router;
}

/** /api/productos/combos: administración de combos, con sesión. */
export function createComboAdminRouter(deps: CombosRouterDependencies) {
  const router = Router();

  router.use(deps.requireAuth);

  router.get(
    "/",
    asyncHandler(async (_request, response) => {
      response.json(await deps.comboQueries.adminList());
    }),
  );

  router.post(
    "/",
    uploadImages,
    asyncHandler(async (request, response) => {
      const { details, removedImageIds } = parseComboForm(parseFormData(request.body?.datos));
      if (removedImageIds.length) throw new HttpError(400, "Un combo nuevo no tiene imágenes para quitar.");
      response.status(201).json(await deps.createCombo.execute(details, uploadedImages(request)));
    }),
  );

  router.get(
    "/:id",
    asyncHandler(async (request, response) => {
      response.json(await deps.comboQueries.getForEdit(parseId(request.params.id)));
    }),
  );

  router.patch(
    "/:id",
    uploadImages,
    asyncHandler(async (request, response) => {
      const id = parseId(request.params.id);
      const { details, removedImageIds } = parseComboForm(parseFormData(request.body?.datos));
      response.json(await deps.editCombo.execute(id, details, removedImageIds, uploadedImages(request)));
    }),
  );

  router.patch(
    "/:id/visibilidad",
    asyncHandler(async (request, response) => {
      const visible = parseVisible((request.body as Record<string, unknown> | undefined)?.visible);
      response.json(await deps.setComboVisibility.execute(parseId(request.params.id), visible));
    }),
  );

  router.delete(
    "/:id",
    asyncHandler(async (request, response) => {
      await deps.deleteCombo.execute(parseId(request.params.id));
      response.status(204).end();
    }),
  );

  return router;
}
