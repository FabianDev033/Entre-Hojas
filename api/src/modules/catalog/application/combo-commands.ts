import type { UnitOfWork } from "../../../shared/application/unit-of-work.js";
import { comboDetails, comboErrors, type ComboDetails, type ComboItem } from "../domain/combo.js";
import { catalogErrors, imageKinds, type ImageKind } from "../domain/plant.js";
import type { ImageStorage, PlantUploads } from "./ports.js";
import { withStoredUploads } from "./plant-commands.js";
import type { ComboAdminView, ComboQueries } from "./combo-queries.js";

/** Repositorios de los combos, dentro de una misma transacción. */
export interface ComboRepositories {
  combos: {
    insert(details: ComboDetails): Promise<number>;
    /** Bloquea el combo; false si no existe. */
    lock(id: number): Promise<boolean>;
    update(id: number, details: ComboDetails): Promise<void>;
    /** false si el combo no existe. */
    setVisible(id: number, visible: boolean): Promise<boolean>;
    delete(id: number): Promise<void>;
  };
  items: {
    /** Reemplaza las plantas del combo. */
    replace(comboId: number, items: readonly ComboItem[]): Promise<void>;
  };
  plants: {
    /** De esos ids, los que existen. */
    existing(ids: readonly number[]): Promise<number[]>;
  };
  images: {
    lockForCombo(comboId: number): Promise<{ id: number; url: string; tipo: string }[]>;
    add(comboId: number, urls: readonly string[], kind: ImageKind): Promise<void>;
    remove(comboId: number, ids: readonly number[]): Promise<void>;
  };
}

export type ComboUnitOfWork = UnitOfWork<ComboRepositories>;

async function checkPlants(plants: ComboRepositories["plants"], items: readonly ComboItem[]) {
  const ids = items.map((item) => item.plantId);
  if ((await plants.existing(ids)).length !== new Set(ids).size) throw comboErrors.plantNotFound();
}

/** Alta de un combo con sus plantas, la portada opcional y la galería, todo o nada. */
export class CreateCombo {
  constructor(
    private readonly unitOfWork: ComboUnitOfWork,
    private readonly storage: ImageStorage,
    private readonly queries: ComboQueries,
  ) {}

  async execute(details: ComboDetails, uploads: PlantUploads): Promise<ComboAdminView> {
    const valid = comboDetails(details);
    const id = await withStoredUploads(this.storage, uploads, (urls) =>
      this.unitOfWork.run(async ({ combos, items, plants, images }) => {
        await checkPlants(plants, valid.items);
        const comboId = await combos.insert(valid);
        await items.replace(comboId, valid.items);
        await images.add(comboId, urls.gallery, imageKinds.gallery);
        if (urls.thumbnail) await images.add(comboId, [urls.thumbnail], imageKinds.thumbnail);
        return comboId;
      }),
    );
    return this.queries.getForEdit(id);
  }
}

/**
 * Guarda el combo desde el editor: datos, plantas, fotos nuevas y quitadas. Una
 * portada nueva reemplaza a la anterior. Las fotos quitadas se borran del storage
 * recién después del commit. Las órdenes viejas no cambian: guardan su copia.
 */
export class EditCombo {
  constructor(
    private readonly unitOfWork: ComboUnitOfWork,
    private readonly storage: ImageStorage,
    private readonly queries: ComboQueries,
  ) {}

  async execute(
    id: number,
    details: ComboDetails,
    removedImageIds: readonly number[],
    uploads: PlantUploads,
  ): Promise<ComboAdminView> {
    const valid = comboDetails(details);
    const removedUrls = await withStoredUploads(this.storage, uploads, (urls) =>
      this.unitOfWork.run(async ({ combos, items, plants, images }) => {
        if (!(await combos.lock(id))) throw comboErrors.comboNotFound();
        await checkPlants(plants, valid.items);
        const current = await images.lockForCombo(id);
        if (current.filter((image) => removedImageIds.includes(image.id)).length !== removedImageIds.length) {
          throw catalogErrors.foreignImage();
        }
        const removed = current.filter(
          (image) =>
            removedImageIds.includes(image.id) || (urls.thumbnail !== null && image.tipo === imageKinds.thumbnail),
        );
        await combos.update(id, valid);
        await items.replace(id, valid.items);
        await images.remove(id, removed.map((image) => image.id));
        await images.add(id, urls.gallery, imageKinds.gallery);
        if (urls.thumbnail) await images.add(id, [urls.thumbnail], imageKinds.thumbnail);
        return removed.map((image) => image.url);
      }),
    );
    await Promise.all(removedUrls.map((url) => this.storage.remove(url)));
    return this.queries.getForEdit(id);
  }
}

/** Muestra u oculta un combo en la tienda desde la lista del panel. */
export class SetComboVisibility {
  constructor(private readonly unitOfWork: ComboUnitOfWork) {}

  async execute(id: number, visible: boolean): Promise<{ id: number; visible: boolean }> {
    await this.unitOfWork.run(async ({ combos }) => {
      if (!(await combos.setVisible(id, visible))) throw comboErrors.comboNotFound();
    });
    return { id, visible };
  }
}

/** Borra un combo con sus fotos. Las órdenes que lo vendieron conservan nombre, precio y plantas. */
export class DeleteCombo {
  constructor(
    private readonly unitOfWork: ComboUnitOfWork,
    private readonly storage: ImageStorage,
  ) {}

  async execute(id: number): Promise<void> {
    const urls = await this.unitOfWork.run(async ({ combos, images }) => {
      if (!(await combos.lock(id))) throw comboErrors.comboNotFound();
      const current = await images.lockForCombo(id);
      await images.remove(id, current.map((image) => image.id));
      await combos.delete(id);
      return current.map((image) => image.url);
    });
    await Promise.all(urls.map((url) => this.storage.remove(url)));
  }
}
