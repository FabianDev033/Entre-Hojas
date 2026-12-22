import { Money } from "../../../shared/domain/money.js";
import { todayInStore } from "../../../shared/domain/store-date.js";
import { comboErrors, combosAvailable, isComboOnSale } from "../domain/combo.js";
import type { PlantImageView } from "./catalog-queries.js";

/** Planta de un combo tal como sale de la base, con lo necesario para la tienda y el panel. */
export interface ComboPlantRecord {
  plantId: number;
  nombre: string;
  familia: string | null;
  /** Unidades de la planta en un combo. */
  cantidad: number;
  precio: number;
  discount: number;
  stock: number;
  habilitado: boolean;
  visible: boolean;
  /** Miniatura (o primera foto) de la planta, para el collage. */
  imagen: string | null;
}

export interface ComboRecord {
  id: number;
  nombre: string;
  descripcion: string | null;
  precio: number;
  visible: boolean;
  destacado: boolean;
  hasta: string | null;
  cupo: number | null;
  /** "icon" = portada personalizada, "detail" = galería. */
  imagenes: PlantImageView[];
  plantas: ComboPlantRecord[];
}

/** Planta de un combo en la tienda. Una planta oculta se muestra sin link a su ficha. */
export interface ComboPlantView {
  plantId: number;
  nombre: string;
  familia: string | null;
  cantidad: number;
  imagen: string | null;
  visible: boolean;
}

/** Tarjeta de combo de la tienda. */
export interface ComboCardView {
  id: number;
  nombre: string;
  precio: number;
  /** Lo que cuestan sus plantas compradas sueltas (precio con su %, sin ofertas). */
  precioSuelto: number;
  /** Portada personalizada; null = la tienda arma un collage con las imágenes de las plantas. */
  portada: string | null;
  plantas: ComboPlantView[];
  /** Combos que se pueden comprar ahora (0 = sin stock). */
  disponibles: number;
  hasta: string | null;
}

/** Ficha de combo de la tienda. */
export interface ComboView extends ComboCardView {
  descripcion: string | null;
  /** Fotos de la galería (sin la portada). */
  imagenes: PlantImageView[];
}

/** Combo completo para el panel. */
export interface ComboAdminView extends Omit<ComboView, "plantas"> {
  visible: boolean;
  destacado: boolean;
  cupo: number | null;
  /** Visible y sin vencer: la tienda lo muestra. */
  aLaVenta: boolean;
  /** Id de la portada personalizada, para poder quitarla. */
  portadaId: number | null;
  plantas: (ComboPlantView & { stock: number; habilitado: boolean })[];
}

/** Puerto de lectura de los combos. */
export interface ComboReadModel {
  list(): Promise<ComboRecord[]>;
  findById(id: number): Promise<ComboRecord | null>;
}

const thumbnailKind = "icon";

function card(record: ComboRecord): ComboCardView {
  const precioSuelto = record.plantas.reduce(
    (total, plant) => total.add(Money.fromDecimal(plant.precio).discount(plant.discount).times(plant.cantidad)),
    Money.zero(),
  );
  return {
    id: record.id,
    nombre: record.nombre,
    precio: record.precio,
    precioSuelto: precioSuelto.toNumber(),
    portada: record.imagenes.find((image) => image.tipo === thumbnailKind)?.url ?? null,
    plantas: record.plantas.map(({ plantId, nombre, familia, cantidad, imagen, visible }) => ({
      plantId,
      nombre,
      familia,
      cantidad,
      imagen,
      visible,
    })),
    disponibles: combosAvailable(
      record.plantas.map((plant) => ({ quantity: plant.cantidad, stock: plant.stock, enabled: plant.habilitado })),
      record.cupo,
    ),
    hasta: record.hasta,
  };
}

function view(record: ComboRecord): ComboView {
  return {
    ...card(record),
    descripcion: record.descripcion,
    imagenes: record.imagenes.filter((image) => image.tipo !== thumbnailKind),
  };
}

function adminView(record: ComboRecord, today: string): ComboAdminView {
  return {
    ...view(record),
    visible: record.visible,
    destacado: record.destacado,
    cupo: record.cupo,
    aLaVenta: isComboOnSale({ visible: record.visible, endsOn: record.hasta }, today),
    portadaId: record.imagenes.find((image) => image.tipo === thumbnailKind)?.id ?? null,
    plantas: record.plantas.map(({ plantId, nombre, familia, cantidad, imagen, visible, stock, habilitado }) => ({
      plantId,
      nombre,
      familia,
      cantidad,
      imagen,
      visible,
      stock,
      habilitado,
    })),
  };
}

/**
 * Lecturas de combos. La tienda ve solo los combos a la venta (visibles y sin
 * vencer); los que se quedaron sin stock o sin cupo siguen apareciendo con
 * `disponibles: 0`.
 */
export class ComboQueries {
  constructor(
    private readonly readModel: ComboReadModel,
    private readonly today: () => string = todayInStore,
  ) {}

  private onSale(record: ComboRecord): boolean {
    return isComboOnSale({ visible: record.visible, endsOn: record.hasta }, this.today());
  }

  async storeCards(): Promise<ComboCardView[]> {
    return (await this.readModel.list()).filter((record) => this.onSale(record)).map(card);
  }

  /** Combos a la venta y con stock (para marcar las plantas que vienen en un combo). */
  async available(): Promise<ComboCardView[]> {
    return (await this.storeCards()).filter((combo) => combo.disponibles > 0);
  }

  /** Combos destacados para el carrusel del hero: a la venta y con stock. */
  async featured(): Promise<ComboCardView[]> {
    return (await this.readModel.list())
      .filter((record) => record.destacado && this.onSale(record))
      .map(card)
      .filter((combo) => combo.disponibles > 0);
  }

  async getPublicById(id: number): Promise<ComboView> {
    const record = await this.readModel.findById(id);
    if (!record || !this.onSale(record)) throw comboErrors.comboNotFound();
    return view(record);
  }

  async adminList(): Promise<ComboAdminView[]> {
    return (await this.readModel.list()).map((record) => adminView(record, this.today()));
  }

  async getForEdit(id: number): Promise<ComboAdminView> {
    const record = await this.readModel.findById(id);
    if (!record) throw comboErrors.comboNotFound();
    return adminView(record, this.today());
  }
}
