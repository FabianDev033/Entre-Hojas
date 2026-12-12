import { catalogErrors } from "../domain/plant.js";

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
}

/** Ficha para el editor del panel: suma las unidades vendidas. */
export type PlantEditView = PlantView & { ventas: number };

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
}

/** Familia especial que la tienda usa para pedir todo el catálogo. */
export const allFamilies = "AllPlants";

/** Puerto de lectura: el adaptador arma las vistas directamente desde SQL. */
export interface CatalogReadModel {
  /** Solo plantas visibles. */
  cards(family: string | null): Promise<PlantCardView[]>;
  findById(id: number): Promise<PlantView | null>;
  /** Unidades vendidas de una planta, según qué estados cuentan como venta. */
  unitsSold(id: number): Promise<number>;
  inventory(): Promise<InventoryRowView[]>;
}

export class CatalogQueries {
  constructor(private readonly readModel: CatalogReadModel) {}

  cardsByFamily(family: string): Promise<PlantCardView[]> {
    return this.readModel.cards(family === allFamilies ? null : family);
  }

  async getById(id: number): Promise<PlantView> {
    const plant = await this.readModel.findById(id);
    if (!plant) throw catalogErrors.plantNotFound();
    return plant;
  }

  /** Ficha de la tienda: una planta oculta no existe para el público. */
  async getPublicById(id: number): Promise<PlantView> {
    const plant = await this.getById(id);
    if (!plant.visible) throw catalogErrors.plantNotFound();
    return plant;
  }

  async getForEdit(id: number): Promise<PlantEditView> {
    const plant = await this.getById(id);
    return { ...plant, ventas: await this.readModel.unitsSold(id) };
  }

  inventory(): Promise<InventoryRowView[]> {
    return this.readModel.inventory();
  }
}
