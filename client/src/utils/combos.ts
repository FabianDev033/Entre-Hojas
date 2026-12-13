import { todayInStore } from "./offers";

/** Planta de un combo como la devuelve la API. Oculta = se vende solo dentro del combo. */
export interface ComboPlant {
  plantId: number;
  nombre: string;
  familia: string | null;
  /** Unidades de la planta en un combo. */
  cantidad: number;
  imagen: string | null;
  visible: boolean;
}

/** Tarjeta de combo de la tienda (`GET /api/combos`). */
export interface ComboCard {
  id: number;
  nombre: string;
  precio: number;
  /** Lo que cuestan sus plantas compradas sueltas. */
  precioSuelto: number;
  /** Portada personalizada; null = collage con las imágenes de las plantas. */
  portada: string | null;
  plantas: ComboPlant[];
  /** Combos que se pueden comprar ahora (0 = sin stock). */
  disponibles: number;
  hasta: string | null;
}

export interface ComboImage {
  id: number;
  url: string;
  tipo: string;
}

/** Ficha de combo de la tienda (`GET /api/combos/:id`). */
export interface ComboDetail extends ComboCard {
  descripcion: string | null;
  imagenes: ComboImage[];
}

/** Combo completo del panel (`GET /api/productos/combos/:id`). */
export interface ComboAdmin extends Omit<ComboDetail, "plantas"> {
  visible: boolean;
  destacado: boolean;
  cupo: number | null;
  /** Visible y sin vencer. */
  aLaVenta: boolean;
  portadaId: number | null;
  plantas: (ComboPlant & { stock: number; habilitado: boolean })[];
}

/** Lo que manda el editor en el campo `datos`. */
export interface ComboInput {
  nombre: string;
  descripcion: string | null;
  precio: number;
  visible: boolean;
  destacado: boolean;
  hasta: string | null;
  cupo: number | null;
  plantas: { plantId: number; cantidad: number }[];
  imagenesEliminadas: number[];
}

/** "Potus Comun" a partir de familia y nombre. */
export const plantName = (plant: { familia: string | null; nombre: string }) =>
  [plant.familia, plant.nombre].filter(Boolean).join(" ");

/** "1× Potus Comun + 2× Monstera Adansonii". */
export const comboContents = (plants: readonly ComboPlant[]) =>
  plants.map((plant) => `${plant.cantidad}× ${plantName(plant)}`).join(" + ");

/** Estado del combo en el panel, en el orden en que Pedro lo tiene que mirar. */
export function comboStatus(combo: ComboAdmin): { label: string; tone: "ok" | "off" } {
  if (!combo.visible) return { label: "Oculto", tone: "off" };
  if (combo.hasta && combo.hasta < todayInStore()) return { label: "Vencido", tone: "off" };
  if (combo.cupo === 0) return { label: "Cupo agotado", tone: "off" };
  if (combo.disponibles === 0) return { label: "Sin stock", tone: "off" };
  return { label: `${combo.disponibles} disponibles`, tone: "ok" };
}

/** Plantas que dejan el combo sin stock: deshabilitadas o con menos unidades de las que lleva un combo. */
export const blockingPlants = (combo: ComboAdmin) =>
  combo.plantas.filter((plant) => !plant.habilitado || plant.stock < plant.cantidad);

/** Lo que se ahorra comprando el combo en vez de las plantas sueltas (0 si no conviene). */
export const comboSavings = (combo: Pick<ComboCard, "precio" | "precioSuelto">) =>
  Math.max(0, combo.precioSuelto - combo.precio);
