import axios from "axios";
import { useEffect, useState } from "react";
import type { Plant } from "../Components/mainLayout/ProductList";
import { API_BASE_URL } from "../utils/apiBaseUrl";

export type PlantFamily = { name: string; count: number };

export type PlantFamilies = {
  /** Familias con al menos una planta, en orden alfabético. null mientras carga. */
  families: PlantFamily[] | null;
  offerCount: number | undefined;
  total: number | undefined;
  error: boolean;
};

const isOffer = (plant: Plant) => Boolean(plant.offer) || (plant.labels ?? [plant.label]).includes("oferta");

/** Arma las categorías de la tienda con las familias que hay cargadas en la base. */
export function usePlantFamilies(): PlantFamilies {
  const [plants, setPlants] = useState<Plant[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    axios
      .get<Plant[]>(`${API_BASE_URL}/api/plantas/familia/AllPlants`, {
        signal: controller.signal,
      })
      .then(({ data }) => setPlants(data))
      .catch((requestError: unknown) => {
        if (!axios.isCancel(requestError)) setError(true);
      });
    return () => controller.abort();
  }, []);

  if (!plants) {
    return { families: error ? [] : null, offerCount: undefined, total: undefined, error };
  }

  const counts = new Map<string, number>();
  for (const plant of plants) {
    const name = plant.family?.trim();
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const families = Array.from(counts, ([name, count]) => ({ name, count })).sort((a, b) =>
    a.name.localeCompare(b.name, "es"),
  );

  return {
    families,
    offerCount: plants.filter(isOffer).length,
    total: plants.length,
    error,
  };
}
