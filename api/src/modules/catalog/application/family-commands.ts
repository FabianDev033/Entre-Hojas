import { catalogErrors, detectImageFormat } from "../domain/plant.js";
import type { CatalogUnitOfWork, ImageStorage, UploadedImage } from "./plant-commands.js";

export interface FamilyImageView {
  nombre: string;
  imagen: string | null;
}

/**
 * Sube la imagen de una familia para las categorías de la tienda. Reemplaza a
 * la anterior, que se borra del storage recién después del commit.
 */
export class SetFamilyImage {
  constructor(
    private readonly unitOfWork: CatalogUnitOfWork,
    private readonly storage: ImageStorage,
  ) {}

  async execute(name: string, file: UploadedImage): Promise<FamilyImageView> {
    const url = await this.storage.save(file.bytes, detectImageFormat(file.bytes, file.type));
    let previous: string | null;
    try {
      previous = await this.unitOfWork.run(async ({ families }) => {
        if (!(await families.exists(name))) throw catalogErrors.familyNotFound();
        const current = await families.lockImage(name);
        await families.setImage(name, url);
        return current;
      });
    } catch (error) {
      await this.storage.remove(url);
      throw error;
    }
    if (previous && previous !== url) await this.storage.remove(previous);
    return { nombre: name, imagen: url };
  }
}

/** Quita la imagen de una familia: la tienda vuelve a su ícono por defecto. */
export class RemoveFamilyImage {
  constructor(
    private readonly unitOfWork: CatalogUnitOfWork,
    private readonly storage: ImageStorage,
  ) {}

  async execute(name: string): Promise<FamilyImageView> {
    const previous = await this.unitOfWork.run(async ({ families }) => {
      const current = await families.lockImage(name);
      if (current) await families.removeImage(name);
      return current;
    });
    if (previous) await this.storage.remove(previous);
    return { nombre: name, imagen: null };
  }
}
