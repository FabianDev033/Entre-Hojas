import { todayInStore } from "../../../shared/domain/store-date.js";
import { catalogErrors, manualLabels, storeLabels } from "../domain/plant.js";
import type { ComboCardView } from "./combo-queries.js";

/** Oferta por cantidad tal como la ve la tienda: solo si se puede usar hoy. */
export interface OfferView {
  cantidad: number;
  /** Precio del pack. */
  precio: number;
  hasta: string | null;
  /** Packs que quedan; null = sin límite propio. */
  cupo: number | null;
}

/** Oferta completa para el panel, esté disponible o no. */
export interface OfferConfigView extends OfferView {
  activa: boolean;
  destacada: boolean;
  /** Prendida, sin vencer y con cupo: la tienda la muestra y el checkout la aplica. */
  disponible: boolean;
}

export interface PlantImageView {
  id: number;
  url: string;
  tipo: string;
}

/** Ficha completa de una planta (tienda y panel). */
export interface PlantView {
  id: number;
  nombre: string;
  familia: string | null;
  stock: number;
  habilitado: boolean;
  visible: boolean;
  actualizado: Date | null;
  precio: number;
  discount: number;
  etiqueta: string | null;
  etiquetas: string[];
  origen: string | null;
  tipo: string | null;
  iluminacion: string | null;
  resistencia: string | null;
  tamano: string | null;
  cuidado: string | null;
  petFriendly: boolean | null;
  descripcion: string | null;
  imagenes: PlantImageView[];
  oferta: OfferView | null;
}

/** Ficha de la tienda: suma los combos disponibles que llevan esta planta. */
export type PublicPlantView = PlantView & { combos: ComboCardView[] };

/** Lo que solo ve el panel: la oferta completa y el umbral de stock bajo. */
export interface PlantAdminFields {
  ofertaConfig: OfferConfigView | null;
  /** Avisa con este stock o menos (0 = sin aviso). */
  stockMinimo: number;
}

/** Ficha para el editor del panel: suma las unidades vendidas y la oferta completa. */
export type PlantEditView = PlantView & PlantAdminFields & { ventas: number };

/** Tarjeta de la tienda. */
export interface PlantCardView {
  id: number;
  stock: number;
  habilitado: boolean;
  name: string;
  family: string | null;
  price: number;
  image: string | null;
  discount: number;
  label: string;
  labels: string[];
  /** Oferta por cantidad disponible hoy ("3 por $18.000"). */
  offer: { quantity: number; price: number } | null;
}

/** Tarjeta de la tienda con el primer combo disponible que lleva la planta. */
export type StoreCardView = PlantCardView & { combo: { id: number; nombre: string } | null };

/** Combos que la tienda puede vender ahora (a la venta y con stock). */
export interface AvailableCombos {
  available(): Promise<ComboCardView[]>;
}

const noCombos: AvailableCombos = { available: async () => [] };

const combosWith = (combos: ComboCardView[], plantId: number) =>
  combos.filter((combo) => combo.plantas.some((plant) => plant.plantId === plantId));

/** Oferta destacada para el hero de la tienda. */
export interface FeaturedOfferView {
  plantId: number;
  nombre: string;
  familia: string | null;
  imagen: string | null;
  /** Precio unitario de lista y su %, para mostrar cuánto se ahorra. */
  precio: number;
  discount: number;
  oferta: OfferView;
}

/** Fila de la pantalla de ofertas del panel. */
export interface OfferRowView {
  plantId: number;
  nombre: string;
  familia: string | null;
  precio: number;
  discount: number;
  stock: number;
  habilitado: boolean;
  visible: boolean;
  oferta: OfferConfigView;
}

/** Fila del inventario del panel. */
export interface InventoryRowView {
  id: number;
  habilitado: boolean;
  visible: boolean;
  nombre: string;
  categoria: string | null;
  stock: number;
  precio: number;
  discount: number;
  ventas: number;
  oferta: { cantidad: number; precio: number; disponible: boolean } | null;
  stockMinimo: number;
  /** Quedan stockMinimo unidades o menos (y el aviso está prendido). */
  stockBajo: boolean;
  /** Imagen de la tarjeta (miniatura o primera foto), para la pantalla de stock. */
  imagen: string | null;
}

/** Familia de plantas con su imagen para las categorías (null = la tienda usa su ícono). */
export interface FamilyView {
  nombre: string;
  /** Plantas de la familia (en la tienda, solo las visibles). */
  cantidad: number;
  imagen: string | null;
}

/** Familia especial que la tienda usa para pedir todo el catálogo. */
export const allFamilies = "AllPlants";

/**
 * Puerto de lectura: el adaptador arma las vistas directamente desde SQL.
 * `today` ("AAAA-MM-DD", Argentina) decide qué ofertas están disponibles.
 */
export interface CatalogReadModel {
  /** Solo plantas visibles. */
  cards(family: string | null, today: string): Promise<PlantCardView[]>;
  findById(id: number, today: string): Promise<(PlantView & PlantAdminFields) | null>;
  /** Unidades vendidas de una planta, según qué estados cuentan como venta. */
  unitsSold(id: number): Promise<number>;
  inventory(today: string): Promise<InventoryRowView[]>;
  /** La oferta destacada si está disponible y su planta se puede comprar (visible, habilitada, con stock para un pack). */
  featuredOffer(today: string): Promise<FeaturedOfferView | null>;
  offers(today: string): Promise<OfferRowView[]>;
  /** Familias con al menos una planta (visible, si onlyVisible), en orden alfabético. */
  families(onlyVisible: boolean): Promise<FamilyView[]>;
}

export class CatalogQueries {
  constructor(
    private readonly readModel: CatalogReadModel,
    private readonly today: () => string = todayInStore,
    private readonly combos: AvailableCombos = noCombos,
  ) {}

  /** Tarjetas de la tienda, con "oferta" puesta sola si hay descuento, oferta por cantidad o combo. */
  async cardsByFamily(family: string): Promise<StoreCardView[]> {
    const [cards, combos] = await Promise.all([
      this.readModel.cards(family === allFamilies ? null : family, this.today()),
      this.combos.available(),
    ]);
    return cards.map((card) => {
      const [combo] = combosWith(combos, card.id);
      const { etiqueta, etiquetas } = storeLabels(
        { etiqueta: card.label || null, etiquetas: card.labels },
        { discount: card.discount, hasQuantityOffer: card.offer !== null, inCombo: combo !== undefined },
      );
      return {
        ...card,
        label: etiqueta ?? "",
        labels: etiquetas,
        combo: combo ? { id: combo.id, nombre: combo.nombre } : null,
      };
    });
  }

  async getById(id: number): Promise<PlantView> {
    const plant = await this.readModel.findById(id, this.today());
    if (!plant) throw catalogErrors.plantNotFound();
    // La configuración completa de la oferta y el umbral de stock son solo para el panel.
    const view: PlantView & Partial<PlantAdminFields> = { ...plant };
    delete view.ofertaConfig;
    delete view.stockMinimo;
    return view;
  }

  /** Ficha de la tienda: una planta oculta no existe para el público. */
  async getPublicById(id: number): Promise<PublicPlantView> {
    const plant = await this.getById(id);
    if (!plant.visible) throw catalogErrors.plantNotFound();
    const combos = combosWith(await this.combos.available(), id);
    const labels = storeLabels(plant, {
      discount: plant.discount,
      hasQuantityOffer: plant.oferta !== null,
      inCombo: combos.length > 0,
    });
    return { ...plant, ...labels, combos };
  }

  /** Editor del panel: solo las etiquetas elegidas a mano (las automáticas no se eligen). */
  async getForEdit(id: number): Promise<PlantEditView> {
    const plant = await this.readModel.findById(id, this.today());
    if (!plant) throw catalogErrors.plantNotFound();
    return { ...plant, ...manualLabels(plant), ventas: await this.readModel.unitsSold(id) };
  }

  inventory(): Promise<InventoryRowView[]> {
    return this.readModel.inventory(this.today());
  }

  featuredOffer(): Promise<FeaturedOfferView | null> {
    return this.readModel.featuredOffer(this.today());
  }

  offers(): Promise<OfferRowView[]> {
    return this.readModel.offers(this.today());
  }

  /** Categorías de la tienda: familias con plantas visibles. */
  storeFamilies(): Promise<FamilyView[]> {
    return this.readModel.families(true);
  }

  /** Todas las familias cargadas, para el panel. */
  adminFamilies(): Promise<FamilyView[]> {
    return this.readModel.families(false);
  }
}
