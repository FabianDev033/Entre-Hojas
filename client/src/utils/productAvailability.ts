/** Desde acá para abajo la ficha avisa que quedan pocas. */
export const LOW_STOCK = 5;

/** "Queda 1", "Quedan 3" o "En stock". */
export function stockLabel(stock: number): string {
  if (stock > LOW_STOCK) return "En stock";
  return stock === 1 ? "Queda 1" : `Quedan ${stock}`;
}

export function isProductAvailable(product: { habilitado: boolean; stock: number }): boolean {
  return product.habilitado && product.stock > 0;
}
