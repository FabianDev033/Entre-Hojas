import type { UnitOfWork } from "../../../shared/application/unit-of-work.js";
import {
  catalogErrors,
  detectImageFormat,
  increaseStock,
  type ImageFormat,
  type PlantDetails,
} from "../domain/plant.js";
import type { CatalogQueries, PlantEditView, PlantView } from "./catalog-queries.js";

/** Archivo tal como llega del formulario. */
export interface UploadedImage {
  bytes: Uint8Array;
  type: string;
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
    lockForPlant(plantId: number): Promise<{ id: number; url: string }[]>;
    add(plantId: number, urls: string[]): Promise<void>;
    remove(plantId: number, ids: number[]): Promise<void>;
    /** Si alguna otra fila sigue usando esa url. */
    isReferenced(url: string): Promise<boolean>;
  };
}

export type CatalogUnitOfWork = UnitOfWork<CatalogRepositories>;

/**
 * Valida y guarda los archivos antes de la transacción. Si el trabajo falla,
 * borra lo que guardó: no quedan archivos huérfanos.
 */
async function withStoredImages<T>(
  storage: ImageStorage,
  files: readonly UploadedImage[],
  work: (urls: string[]) => Promise<T>,
): Promise<T> {
  const formats = files.map((file) => detectImageFormat(file.bytes, file.type));
  const urls: string[] = [];
  try {
    for (const [index, file] of files.entries()) urls.push(await storage.save(file.bytes, formats[index]));
    return await work(urls);
  } catch (error) {
    await Promise.all(urls.map((url) => storage.remove(url)));
    throw error;
  }
}

/** Alta de un producto con su stock inicial y sus imágenes, todo o nada. */
export class CreatePlant {
  constructor(
    private readonly unitOfWork: CatalogUnitOfWork,
    private readonly storage: ImageStorage,
    private readonly queries: CatalogQueries,
  ) {}

  async execute(details: PlantDetails, stock: number, files: readonly UploadedImage[]): Promise<PlantEditView> {
    const complete = { ...details, petFriendly: details.petFriendly ?? null, habilitado: details.habilitado ?? true, visible: details.visible ?? true };
    const id = await withStoredImages(this.storage, files, (urls) =>
      this.unitOfWork.run(async ({ plants, images }) => {
        const plantId = await plants.insert(complete, stock);
        await images.add(plantId, urls);
        return plantId;
      }),
    );
    return this.queries.getForEdit(id);
  }
}

/**
 * Guarda la ficha desde el editor: datos, imágenes nuevas y quitadas. El stock
 * no se toca. Las imágenes quitadas que nadie más usa se borran del storage
 * recién después del commit.
 */
export class EditPlant {
  constructor(
    private readonly unitOfWork: CatalogUnitOfWork,
    private readonly storage: ImageStorage,
    private readonly queries: CatalogQueries,
  ) {}

  async execute(
    id: number,
    details: PlantDetails,
    removedImageIds: readonly number[],
    files: readonly UploadedImage[],
  ): Promise<PlantEditView> {
    const unused = await withStoredImages(this.storage, files, (urls) =>
      this.unitOfWork.run(async ({ plants, images }) => {
        if ((await plants.lockStock(id)) === null) throw catalogErrors.plantNotFound();
        const current = await images.lockForPlant(id);
        const removed = current.filter((image) => removedImageIds.includes(image.id));
        if (removed.length !== removedImageIds.length) throw catalogErrors.foreignImage();
        await plants.update(id, details);
        await images.remove(id, [...removedImageIds]);
        await images.add(id, urls);
        const orphans: string[] = [];
        for (const image of removed) if (!(await images.isReferenced(image.url))) orphans.push(image.url);
        return orphans;
      }),
    );
    await Promise.all(unused.map((url) => this.storage.remove(url)));
    return this.queries.getForEdit(id);
  }
}

/** Suma unidades al stock desde el inventario del panel. */
export class AddStock {
  constructor(
    private readonly unitOfWork: CatalogUnitOfWork,
    private readonly queries: CatalogQueries,
  ) {}

  async execute(id: number, amount: number): Promise<PlantView> {
    await this.unitOfWork.run(async ({ plants }) => {
      const current = await plants.lockStock(id);
      if (current === null) throw catalogErrors.plantNotFound();
      await plants.setStock(id, increaseStock(current, amount));
    });
    return this.queries.getById(id);
  }
}

/** Muestra u oculta una planta en la tienda desde el inventario del panel. */
export class SetPlantVisibility {
  constructor(private readonly unitOfWork: CatalogUnitOfWork) {}

  async execute(id: number, visible: boolean): Promise<{ id: number; visible: boolean }> {
    await this.unitOfWork.run(async ({ plants }) => {
      if (!(await plants.setVisible(id, visible))) throw catalogErrors.plantNotFound();
    });
    return { id, visible };
  }
}
