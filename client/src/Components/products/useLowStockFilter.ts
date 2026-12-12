import { useSearchParams } from "react-router-dom";

const param = "filtro";
const value = "stock-bajo";

/**
 * Filtro "Stock bajo" del inventario, guardado en la url (?filtro=stock-bajo)
 * para que el aviso push abra la lista ya filtrada y el filtro sobreviva al recargar.
 */
export function useLowStockFilter(): [boolean, (on: boolean) => void] {
  const [params, setParams] = useSearchParams();
  const on = params.get(param) === value;
  const set = (next: boolean) =>
    setParams(
      (current) => {
        const updated = new URLSearchParams(current);
        if (next) updated.set(param, value);
        else updated.delete(param);
        return updated;
      },
      { replace: true },
    );
  return [on, set];
}
