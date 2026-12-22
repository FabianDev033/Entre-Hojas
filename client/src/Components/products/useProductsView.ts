import { useSearchParams } from "react-router-dom";

export type ProductsView = "lista" | "stock";

/** Vista de Productos (lista o stock), en la url (?vista=stock) para que sobreviva al recargar. */
export function useProductsView(): [ProductsView, (view: ProductsView) => void] {
  const [params, setParams] = useSearchParams();
  const view: ProductsView = params.get("vista") === "stock" ? "stock" : "lista";
  const set = (next: ProductsView) =>
    setParams(
      (current) => {
        const updated = new URLSearchParams(current);
        if (next === "stock") updated.set("vista", "stock");
        else updated.delete("vista");
        return updated;
      },
      { replace: true },
    );
  return [view, set];
}
