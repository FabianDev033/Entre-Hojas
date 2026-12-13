export interface CartStorageItem {
  plantId: number;
  quantity: number;
}

export const CART_STORAGE_KEY = "entre-hojas-cart";

function isCartStorageItem(value: unknown): value is CartStorageItem {
  if (!value || typeof value !== "object") return false;

  const item = value as CartStorageItem;
  return (
    Number.isInteger(item.plantId) &&
    item.plantId > 0 &&
    Number.isInteger(item.quantity) &&
    item.quantity > 0
  );
}

function normalizeCart(items: CartStorageItem[]): CartStorageItem[] {
  const quantities = new Map<number, number>();

  items.forEach(({ plantId, quantity }) => {
    quantities.set(plantId, (quantities.get(plantId) ?? 0) + quantity);
  });

  return Array.from(quantities, ([plantId, quantity]) => ({ plantId, quantity }));
}

export function getCartItems(): CartStorageItem[] {
  if (typeof window === "undefined") return [];

  try {
    const storedCart: unknown = JSON.parse(
      window.localStorage.getItem(CART_STORAGE_KEY) ?? "[]",
    );

    if (!Array.isArray(storedCart)) return [];
    return normalizeCart(storedCart.filter(isCartStorageItem));
  } catch {
    return [];
  }
}

export function saveCartItems(items: CartStorageItem[]) {
  window.localStorage.setItem(
    CART_STORAGE_KEY,
    JSON.stringify(normalizeCart(items.filter(isCartStorageItem))),
  );
}

export function addToCart(plantId: number, quantity: number) {
  const currentItems = getCartItems();
  saveCartItems([...currentItems, { plantId, quantity }]);
}


/** Combo en el carrito. Va aparte de las plantas: el servidor lo cobra a precio fijo. */
export interface CartComboItem {
  comboId: number;
  quantity: number;
}

export const CART_COMBOS_STORAGE_KEY = "entre-hojas-cart-combos";

function isCartComboItem(value: unknown): value is CartComboItem {
  if (!value || typeof value !== "object") return false;
  const item = value as CartComboItem;
  return Number.isInteger(item.comboId) && item.comboId > 0 && Number.isInteger(item.quantity) && item.quantity > 0;
}

function normalizeCombos(items: CartComboItem[]): CartComboItem[] {
  const quantities = new Map<number, number>();
  items.forEach(({ comboId, quantity }) => quantities.set(comboId, (quantities.get(comboId) ?? 0) + quantity));
  return Array.from(quantities, ([comboId, quantity]) => ({ comboId, quantity }));
}

export function getCartCombos(): CartComboItem[] {
  if (typeof window === "undefined") return [];
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(CART_COMBOS_STORAGE_KEY) ?? "[]");
    return Array.isArray(stored) ? normalizeCombos(stored.filter(isCartComboItem)) : [];
  } catch {
    return [];
  }
}

export function saveCartCombos(items: CartComboItem[]) {
  window.localStorage.setItem(CART_COMBOS_STORAGE_KEY, JSON.stringify(normalizeCombos(items.filter(isCartComboItem))));
}
