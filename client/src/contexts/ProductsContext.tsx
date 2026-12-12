import axios from "axios";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { API_BASE_URL } from "../utils/apiBaseUrl";

export type Product = {
  id: number;
  nombre: string;
  categoria: string | null;
  stock: number;
  /** Avisa con este stock o menos (0 = sin aviso). */
  stockMinimo: number;
  /** Quedan stockMinimo unidades o menos: lo calcula la API. */
  stockBajo: boolean;
  habilitado: boolean;
  /** Oculto = no aparece en la tienda. */
  visible: boolean;
  /** Resumen de la oferta por cantidad, si tiene. */
  oferta: { cantidad: number; precio: number; disponible: boolean } | null;
  precio: number;
  discount: number;
  ventas: number;
  /** Miniatura (o primera foto) para la pantalla de stock. */
  imagen: string | null;
};

/** Un cambio de la pantalla de stock: sumar `cantidad` unidades a la planta `id`. */
export type StockAddition = { id: number; cantidad: number };

type ProductsContextValue = {
  products: Product[];
  isLoading: boolean;
  error: string | null;
  refreshProducts: () => Promise<void>;
  addStock: (id: number, amount: number) => Promise<void>;
  /** Guarda varios cambios juntos: si uno falla no se guarda ninguno. */
  addStocks: (additions: StockAddition[]) => Promise<void>;
  setVisible: (id: number, visible: boolean) => Promise<void>;
};

const fetchInventory = () =>
  axios.get<Product[]>(`${API_BASE_URL}/api/productos/inventario`, {
    withCredentials: true,
  });

/** Misma regla que la API (stock bajo = stockMinimo o menos, 0 apaga el aviso), para no recargar todo el inventario. */
const withStock = (product: Product, stock: number): Product => ({
  ...product,
  stock,
  stockBajo: product.stockMinimo > 0 && stock <= product.stockMinimo,
});

const ProductsContext = createContext<ProductsContextValue | null>(null);

export function ProductsProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshProducts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setProducts((await fetchInventory()).data);
    } catch {
      setError("No se pudieron cargar los productos.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initial load: state is only set after the request settles.
  useEffect(() => {
    let active = true;
    fetchInventory()
      .then((response) => {
        if (active) setProducts(response.data);
      })
      .catch(() => {
        if (active) setError("No se pudieron cargar los productos.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const addStock = useCallback(async (id: number, amount: number) => {
    if (!Number.isSafeInteger(amount) || amount < 1) {
      throw new Error("La cantidad a agregar debe ser un entero positivo.");
    }
    const response = await axios.patch<{ stock: number }>(
      `${API_BASE_URL}/api/productos/${id}/stock`,
      { cantidad: amount },
      { withCredentials: true },
    );
    setProducts((current) => current.map((product) =>
      product.id === id ? withStock(product, Number(response.data.stock)) : product,
    ));
  }, []);

  const addStocks = useCallback(async (additions: StockAddition[]) => {
    const response = await axios.patch<{ id: number; stock: number }[]>(
      `${API_BASE_URL}/api/productos/stock`,
      { cambios: additions },
      { withCredentials: true },
    );
    const saved = new Map(response.data.map(({ id, stock }) => [id, Number(stock)]));
    setProducts((current) => current.map((product) =>
      saved.has(product.id) ? withStock(product, saved.get(product.id)!) : product,
    ));
  }, []);

  const setVisible = useCallback(async (id: number, visible: boolean) => {
    const response = await axios.patch<{ visible: boolean }>(
      `${API_BASE_URL}/api/productos/${id}/visibilidad`,
      { visible },
      { withCredentials: true },
    );
    setProducts((current) => current.map((product) =>
      product.id === id ? { ...product, visible: response.data.visible } : product,
    ));
  }, []);

  const value = useMemo(
    () => ({ products, isLoading, error, refreshProducts, addStock, addStocks, setVisible }),
    [products, isLoading, error, refreshProducts, addStock, addStocks, setVisible],
  );

  return <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useProducts() {
  const context = useContext(ProductsContext);
  if (!context) throw new Error("useProducts debe usarse dentro de ProductsProvider");
  return context;
}
