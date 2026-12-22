import axios from "axios";
import { useEffect, useState } from "react";
import { API_BASE_URL } from "../utils/apiBaseUrl";
import type { ComboCard } from "../utils/combos";

/**
 * Combos de la tienda. `destacados` trae solo los que Pedro marcó para el hero.
 * undefined mientras carga; si falla queda en [] para no romper el inicio.
 */
export function useCombos(destacados = false): ComboCard[] | undefined {
  const [combos, setCombos] = useState<ComboCard[] | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();
    axios
      .get<ComboCard[]>(`${API_BASE_URL}/api/combos${destacados ? "/destacados" : ""}`, { signal: controller.signal })
      .then(({ data }) => setCombos(Array.isArray(data) ? data : []))
      .catch((error: unknown) => {
        if (!axios.isCancel(error)) setCombos([]);
      });
    return () => controller.abort();
  }, [destacados]);

  return combos;
}
