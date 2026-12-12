import type { UnitOfWork } from "../../../shared/application/unit-of-work.js";
import type { Money } from "../../../shared/domain/money.js";
import { catalogErrors } from "../domain/plant.js";
import { offerErrors, quantityOffer, type QuantityOffer } from "../domain/offer.js";
import type { CatalogQueries, PlantEditView } from "./catalog-queries.js";

/** Repositorios de las ofertas, dentro de una misma transacción. */
export interface OfferRepositories {
  plants: {
    /** Precio y % de la planta, bloqueándola; null si no existe. */
    lockPrice(id: number): Promise<{ price: Money; discountPercent: number } | null>;
  };
  offers: {
    /** Crea o reemplaza la oferta de la planta. */
    save(plantId: number, offer: QuantityOffer): Promise<void>;
    /** false si la planta no tenía oferta. */
    remove(plantId: number): Promise<boolean>;
    /** Saca la marca de destacada a todas las ofertas menos la de esa planta. */
    unfeatureOthers(plantId: number): Promise<void>;
  };
}

export type OfferUnitOfWork = UnitOfWork<OfferRepositories>;

/**
 * Guarda la oferta por cantidad de una planta desde el panel. El pack tiene que
 * salir más barato que las unidades sueltas al precio de hoy. Si se marca como
 * destacada, pasa a ser la única que va al hero.
 */
export class SaveOffer {
  constructor(
    private readonly unitOfWork: OfferUnitOfWork,
    private readonly queries: CatalogQueries,
  ) {}

  async execute(plantId: number, offer: QuantityOffer): Promise<PlantEditView> {
    await this.unitOfWork.run(async ({ plants, offers }) => {
      const plant = await plants.lockPrice(plantId);
      if (!plant) throw catalogErrors.plantNotFound();
      const valid = quantityOffer(offer, plant.price.discount(plant.discountPercent));
      if (valid.featured) await offers.unfeatureOthers(plantId);
      await offers.save(plantId, valid);
    });
    return this.queries.getForEdit(plantId);
  }
}

/** Borra la oferta de una planta. Las órdenes viejas conservan lo que se descontó. */
export class RemoveOffer {
  constructor(
    private readonly unitOfWork: OfferUnitOfWork,
    private readonly queries: CatalogQueries,
  ) {}

  async execute(plantId: number): Promise<PlantEditView> {
    await this.unitOfWork.run(async ({ plants, offers }) => {
      if (!(await plants.lockPrice(plantId))) throw catalogErrors.plantNotFound();
      if (!(await offers.remove(plantId))) throw offerErrors.offerNotFound();
    });
    return this.queries.getForEdit(plantId);
  }
}
