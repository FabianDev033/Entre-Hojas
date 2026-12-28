import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  CART_COMBOS_STORAGE_KEY,
  CART_STORAGE_KEY,
  type CartComboItem,
  type CartStorageItem,
  getCartCombos,
  getCartItems,
  saveCartCombos,
  saveCartItems,
} from "../utils/cart";

interface CartContextType {
  cart: CartStorageItem[];
  totalItems: number;
  /** Suma unidades sin que la línea pase de `max`. Devuelve cuántas entraron. */
  addItem: (plantId: number, quantity: number, max: number) => number;
  removeItem: (plantId: number) => void;
  clearCart: () => void;
  setQuantity: (plantId: number, quantity: number) => void;
  combos: CartComboItem[];
  /** Igual que `addItem`, para combos. */
  addCombo: (comboId: number, quantity: number, max: number) => number;
  removeCombo: (comboId: number) => void;
  setComboQuantity: (comboId: number, quantity: number) => void;
}

const isPositiveInteger = (value: number) => Number.isInteger(value) && value > 0;

const CartContext = createContext<CartContextType | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartStorageItem[]>(getCartItems);
  const [combos, setCombos] = useState<CartComboItem[]>(getCartCombos);

  useEffect(() => {
    const syncCart = (event: StorageEvent) => {
      if (event.key === CART_STORAGE_KEY) setCart(getCartItems());
      if (event.key === CART_COMBOS_STORAGE_KEY) setCombos(getCartCombos());
    };

    window.addEventListener("storage", syncCart);
    return () => window.removeEventListener("storage", syncCart);
  }, []);

  const updateCart = useCallback((update: (items: CartStorageItem[]) => CartStorageItem[]) => {
    setCart((current) => {
      const next = update(current);
      saveCartItems(next);
      return next;
    });
  }, []);

  const addItem = useCallback((plantId: number, quantity: number, max: number) => {
    if (!isPositiveInteger(plantId) || !isPositiveInteger(quantity)) return 0;
    const inCart = cart.find((item) => item.plantId === plantId)?.quantity ?? 0;
    const added = Math.min(quantity, max - inCart);
    if (added <= 0) return 0;

    updateCart((current) =>
      current.some((item) => item.plantId === plantId)
        ? current.map((item) => (item.plantId === plantId ? { ...item, quantity: inCart + added } : item))
        : [...current, { plantId, quantity: added }],
    );
    return added;
  }, [cart, updateCart]);

  const removeItem = useCallback((plantId: number) => {
    updateCart((current) => current.filter((item) => item.plantId !== plantId));
  }, [updateCart]);

  const updateCombos = useCallback((update: (items: CartComboItem[]) => CartComboItem[]) => {
    setCombos((current) => {
      const next = update(current);
      saveCartCombos(next);
      return next;
    });
  }, []);

  const addCombo = useCallback((comboId: number, quantity: number, max: number) => {
    if (!isPositiveInteger(comboId) || !isPositiveInteger(quantity)) return 0;
    const inCart = combos.find((item) => item.comboId === comboId)?.quantity ?? 0;
    const added = Math.min(quantity, max - inCart);
    if (added <= 0) return 0;

    updateCombos((current) =>
      current.some((item) => item.comboId === comboId)
        ? current.map((item) => (item.comboId === comboId ? { ...item, quantity: inCart + added } : item))
        : [...current, { comboId, quantity: added }],
    );
    return added;
  }, [combos, updateCombos]);

  const removeCombo = useCallback((comboId: number) => {
    updateCombos((current) => current.filter((item) => item.comboId !== comboId));
  }, [updateCombos]);

  const setComboQuantity = useCallback((comboId: number, quantity: number) => {
    if (quantity <= 0) {
      removeCombo(comboId);
      return;
    }
    updateCombos((current) => current.map((item) => (item.comboId === comboId ? { ...item, quantity } : item)));
  }, [removeCombo, updateCombos]);

  const clearCart = useCallback(() => {
    updateCart(() => []);
    updateCombos(() => []);
  }, [updateCart, updateCombos]);

  const setQuantity = useCallback((plantId: number, quantity: number) => {
    if (quantity <= 0) {
      removeItem(plantId);
      return;
    }

    updateCart((current) =>
      current.map((item) =>
        item.plantId === plantId ? { ...item, quantity } : item,
      ),
    );
  }, [removeItem, updateCart]);

  const totalItems = cart.length + combos.length;
  const value = useMemo(() => ({
    cart,
    totalItems,
    addItem,
    removeItem,
    clearCart,
    setQuantity,
    combos,
    addCombo,
    removeCombo,
    setComboQuantity,
  }), [addCombo, addItem, cart, clearCart, combos, removeCombo, removeItem, setComboQuantity, setQuantity, totalItems]);

  return (
    <CartContext.Provider
      value={value}
    >
      {children}
    </CartContext.Provider>
  );
}

// Context hooks must share this module with their provider.
// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart debe usarse dentro de CartProvider");
  }

  return context;
}
