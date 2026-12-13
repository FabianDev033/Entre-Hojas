import multer from "multer";
import { HttpError } from "../../../shared/http/http-error.js";

const images = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 11, fields: 2, fieldSize: 200_000, parts: 13 },
  fileFilter: (_request, file, callback) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      callback(new HttpError(400, "Usá imágenes JPG, PNG o WebP."));
      return;
    }
    callback(null, true);
  },
});

/** Formulario de la planta: hasta 10 fotos de galería y una miniatura. */
export const uploadImages = images.fields([
  { name: "imagenes", maxCount: 10 },
  { name: "miniatura", maxCount: 1 },
]);

/** Imagen de una familia: un solo archivo en el campo `imagen`. */
export const uploadFamilyImage = images.single("imagen");
