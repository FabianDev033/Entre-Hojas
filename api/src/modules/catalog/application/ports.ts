import type { UnitOfWork } from "../../../shared/application/unit-of-work.js";
import type { ImageFormat, ImageKind, PlantDetails } from "../domain/plant.js";

/** Archivo tal como llega del formulario. */
export interface UploadedImage {
  bytes: Uint8Array;
  type: string;
}

/** Imágenes nuevas del formulario: fotos de la galería y, opcional, una miniatura que reemplaza a la actual. */
export interface PlantUploads {
  gallery: readonly UploadedImage[];
  thumbnail: UploadedImage | null;
}

/**
 * Puerto de almacenamiento de imágenes. En desarrollo guarda en disco
 * (/uploads) y en el deploy en R2 o Cloudflare Images; lo elige IMAGE_STORAGE.
 */
export interface ImageStorage {
  /** Guarda la imagen y devuelve la url que se persiste en la base. */
  save(bytes: Uint8Array, format: ImageFormat): Promise<string>;
  /** Borra una imagen guardada. Ignora urls que no son suyas (assets del cliente). */
  remove(url: string): Promise<void>;
}

/** Repositorios que comparten la transacción de cada comando. */
export interface CatalogRepositories {
  plants: {
    insert(details: PlantDetails, stock: number): Promise<number>;
    /** Stock actual, bloqueando la planta; null si no existe. */
    lockStock(id: number): Promise<number | null>;
    update(id: number, details: PlantDetails): Promise<void>;
    setStock(id: number, stock: number): Promise<void>;
    /** false si la planta no existe. */
    setVisible(id: number, visible: boolean): Promise<boolean>;
  };
  images: {
    /** Imágenes de la planta, bloqueadas hasta el fin de la transacción. */
    lockForPlant(plantId: number): Promise<{ id: number; url: string; tipo: string }[]>;
    add(plantId: number, urls: string[], kind: ImageKind): Promise<void>;
    remove(plantId: number, ids: number[]): Promise<void>;
    /** Si alguna otra fila sigue usando esa url. */
    isReferenced(url: string): Promise<boolean>;
  };
  families: {
    /** Si alguna planta tiene esa familia. */
    exists(name: string): Promise<boolean>;
    /** Imagen actual de la familia, bloqueada hasta el fin de la transacción. */
    lockImage(name: string): Promise<string | null>;
    setImage(name: string, url: string): Promise<void>;
    removeImage(name: string): Promise<void>;
  };
}

export type CatalogUnitOfWork = UnitOfWork<CatalogRepositories>;
