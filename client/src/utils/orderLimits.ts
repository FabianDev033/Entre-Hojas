/** Topes de un pedido de la tienda. Son los de `api/src/shared/domain/limits.ts`: el servidor los valida igual. */
export const MAX_UNITS_PER_PLANT = 10;
export const MAX_UNITS_PER_ORDER = 30;

export interface PlantLine {
  plantId: number;
  name: string;
  quantity: number;
}

export interface ComboLine {
  name: string;
  quantity: number;
  /** Unidades de cada planta en un combo. */
  plants: readonly { plantId: number; cantidad: number }[];
}

/** Si el pedido pasa el tope por planta o el total, sumando las plantas que van en combos. */
export function exceedsOrderLimits(plants: readonly PlantLine[], combos: readonly ComboLine[]): boolean {
  const units = new Map<number, number>();
  const add = (plantId: number, quantity: number) => units.set(plantId, (units.get(plantId) ?? 0) + quantity);
  plants.forEach((line) => add(line.plantId, line.quantity));
  combos.forEach((line) => line.plants.forEach((plant) => add(plant.plantId, plant.cantidad * line.quantity)));

  const quantities = [...units.values()];
  return (
    quantities.some((quantity) => quantity > MAX_UNITS_PER_PLANT) ||
    quantities.reduce((total, quantity) => total + quantity, 0) > MAX_UNITS_PER_ORDER
  );
}

/** Mensaje de WhatsApp para coordinar un pedido grande, con lo que hay en el carrito. */
export const bulkOrderMessage = (lines: readonly { name: string; quantity: number }[]) =>
  ["¡Hola! Quiero hacer un pedido grande en Entre Hojas:", ...lines.map(({ name, quantity }) => `- ${quantity} × ${name}`)].join("\n");
