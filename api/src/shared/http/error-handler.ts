import type { ErrorRequestHandler } from "express";
import multer from "multer";
import { DomainError, type DomainErrorKind } from "../domain/domain-error.js";
import { HttpError } from "./http-error.js";

const statusByKind: Record<DomainErrorKind, number> = {
  invalid: 400,
  unauthorized: 401,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
};

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof multer.MulterError) {
    const message = error.code === "LIMIT_FILE_SIZE"
      ? "Cada imagen puede pesar hasta 5 MB."
      : "Podés agregar hasta 10 imágenes por guardado. Revisá los archivos seleccionados.";
    return response.status(400).json({ error: message });
  }
  if (error instanceof DomainError) {
    if (error.retryAfterSeconds !== undefined) response.setHeader("Retry-After", String(error.retryAfterSeconds));
    return response.status(statusByKind[error.kind]).json({ error: error.message });
  }
  if (error instanceof HttpError) {
    return response.status(error.statusCode).json({ error: error.message });
  }
  console.error(error);
  return response.status(500).json({ error: "Internal server error." });
};
