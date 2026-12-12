import { useCallback, useMemo, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { useProducts, type Product } from "../../contexts/ProductsContext";

/** Cómo está el stock de una planta, de más a menos urgente. */
export type StockLevel = "out" | "low" | "few" | "ok";

/** "Queda poco" = hasta 2 unidades por encima del aviso (solo si el aviso está prendido). */
const fewMargin = 2;

export function stockLevel(product: Pick<Product, "stock" | "stockMinimo" | "stockBajo">): StockLevel {
  if (product.stock <= 0) return "out";
  if (product.stockBajo) return "low";
  if (product.stockMinimo > 0 && product.stock <= product.stockMinimo + fewMargin) return "few";
  return "ok";
}

export const stockGroups: { level: StockLevel; label: string }[] = [
  { level: "out", label: "Agotadas" },
  { level: "low", label: "Stock bajo" },
  { level: "few", label: "Queda poco" },
  { level: "ok", label: "Resto" },
];

/** Color del texto de cada grupo. */
export const levelText: Record<StockLevel, string> = {
  out: "text-cancel",
  low: "text-cancel",
  few: "text-warn",
  ok: "text-black/70",
};

/** Agrupa por urgencia; dentro de cada grupo, menos stock primero y después por nombre. */
export function groupByLevel(products: Product[]) {
  const sorted = [...products].sort(
    (a, b) => a.stock - b.stock || a.nombre.localeCompare(b.nombre, "es"),
  );
  return stockGroups
    .map((group) => ({ ...group, products: sorted.filter((product) => stockLevel(product) === group.level) }))
    .filter((group) => group.products.length > 0);
}

/** Tope por planta en un solo guardado, para que un dedazo no sume 10000. */
export const maxAddition = 9999;

/**
 * Cambios pendientes de la pantalla de stock: se acumulan por planta y se
 * guardan todos juntos con un solo botón (todo o nada en la API).
 */
export function useStockDraft() {
  const { addStocks } = useProducts();
  const [draft, setDraft] = useState<Record<number, number>>({});
  const [isSaving, setIsSaving] = useState(false);

  const set = useCallback((id: number, amount: number) => {
    setDraft((current) => {
      const value = Math.min(maxAddition, Math.max(0, Math.floor(Number.isFinite(amount) ? amount : 0)));
      const next = { ...current };
      if (value > 0) next[id] = value;
      else delete next[id];
      return next;
    });
  }, []);

  const add = useCallback(
    (id: number, amount: number) => set(id, (draft[id] ?? 0) + amount),
    [draft, set],
  );

  const additions = useMemo(
    () => Object.entries(draft).map(([id, cantidad]) => ({ id: Number(id), cantidad })),
    [draft],
  );
  const units = additions.reduce((total, { cantidad }) => total + cantidad, 0);

  const discard = useCallback(() => setDraft({}), []);

  const save = useCallback(async () => {
    if (additions.length === 0) return;
    setIsSaving(true);
    try {
      await addStocks(additions);
      toast.success(
        additions.length === 1 ? "Stock actualizado." : `Stock actualizado en ${additions.length} plantas.`,
      );
      setDraft({});
    } catch (error) {
      toast.error(
        axios.isAxiosError(error) && typeof error.response?.data?.error === "string"
          ? error.response.data.error
          : "No se pudo guardar el stock. No se cambió nada.",
      );
    } finally {
      setIsSaving(false);
    }
  }, [additions, addStocks]);

  return { draft, count: additions.length, units, set, add, save, discard, isSaving };
}

export type StockDraft = ReturnType<typeof useStockDraft>;

/** Texto del resumen: "3 plantas · +21". */
export const draftSummary = (draft: StockDraft) =>
  `${draft.count} ${draft.count === 1 ? "planta" : "plantas"} · +${draft.units}`;
