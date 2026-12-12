import type { UnitOfWork } from "../../../shared/application/unit-of-work.js";
import {
  catalogErrors,
  detectImageFormat,
  imageKinds,
  increaseStock,
  type ImageFormat,
  type ImageKind,
  type PlantDetails,
} from "../domain/plant.js";
import type { CatalogQueries, PlantEditView, PlantView } from "./catalog-queries.js";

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

/** Guarda galería y miniatura juntas; `work` recibe las urls separadas. */
function withStoredUploads<T>(
  storage: ImageStorage,
  uploads: PlantUploads,
  work: (urls: { gallery: string[]; thumbnail: string | null }) => Promise<T>,
): Promise<T> {
  const files = uploads.thumbnail ? [...uploads.gallery, uploads.thumbnail] : [...uploads.gallery];
  return withStoredImages(storage, files, (urls) =>
    work({
      gallery: urls.slice(0, uploads.gallery.length),
      thumbnail: uploads.thumbnail ? urls[uploads.gallery.length] : null,
    }),
  );
}

/** Alta de un producto con su stock inicial y sus imágenes, todo o nada. */
export class CreatePlant {
  constructor(
    private readonly unitOfWork: CatalogUnitOfWork,
    private readonly storage: ImageStorage,
    private readonly queries: CatalogQueries,
  ) {}

  async execute(details: PlantDetails, stock: number, uploads: PlantUploads): Promise<PlantEditView> {
    const complete = { ...details, petFriendly: details.petFriendly ?? null, habilitado: details.habilitado ?? true, visible: details.visible ?? true };
    const id = await withStoredUploads(this.storage, uploads, (urls) =>
      this.unitOfWork.run(async ({ plants, images }) => {
        const plantId = await plants.insert(complete, stock);
        await images.add(plantId, urls.gallery, imageKinds.gallery);
        if (urls.thumbnail) await images.add(plantId, [urls.thumbnail], imageKinds.thumbnail);
        return plantId;
      }),
    );
    return this.queries.getForEdit(id);
  }
}

/**
 * Guarda la ficha desde el editor: datos, imágenes nuevas y quitadas. Una
 * miniatura nueva reemplaza a la anterior. El stock no se toca. Las imágenes quitadas que nadie más usa se borran del storage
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
    uploads: PlantUploads,
  ): Promise<PlantEditView> {
    const unused = await withStoredUploads(this.storage, uploads, (urls) =>
      this.unitOfWork.run(async ({ plants, images }) => {
        if ((await plants.lockStock(id)) === null) throw catalogErrors.plantNotFound();
        const current = await images.lockForPlant(id);
        if (current.filter((image) => removedImageIds.includes(image.id)).length !== removedImageIds.length) {
          throw catalogErrors.foreignImage();
        }
        const removed = current.filter(
          (image) =>
            removedImageIds.includes(image.id) || (urls.thumbnail !== null && image.tipo === imageKinds.thumbnail),
        );
        await plants.update(id, details);
        await images.remove(id, removed.map((image) => image.id));
        await images.add(id, urls.gallery, imageKinds.gallery);
        if (urls.thumbnail) await images.add(id, [urls.thumbnail], imageKinds.thumbnail);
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

/** Un cambio de la pantalla de stock: sumar `cantidad` unidades a la planta `id`. */
export interface StockAddition {
  id: number;
  cantidad: number;
}

/**
 * Suma stock a varias plantas de una vez (pantalla de stock del panel). Todo o
 * nada: si una planta no existe o se pasa del máximo, no se guarda ningún cambio.
 * Los ids repetidos se juntan y se bloquean en orden para no cruzarse con otra
 * transacción que toque las mismas plantas.
 */
export class AddStocks {
  constructor(private readonly unitOfWork: CatalogUnitOfWork) {}

  async execute(additions: StockAddition[]): Promise<{ id: number; stock: number }[]> {
    const byPlant = new Map<number, number>();
    for (const { id, cantidad } of additions) byPlant.set(id, (byPlant.get(id) ?? 0) + cantidad);
    const ids = [...byPlant.keys()].sort((a, b) => a - b);
    return this.unitOfWork.run(async ({ plants }) => {
      const saved: { id: number; stock: number }[] = [];
      for (const id of ids) {
        const current = await plants.lockStock(id);
        if (current === null) throw catalogErrors.plantNotFound();
        const stock = increaseStock(current, byPlant.get(id)!);
        await plants.setStock(id, stock);
        saved.push({ id, stock });
      }
      return saved;
    });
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
