import axios from "axios";
import { useEffect, useState } from "react";
import { API_BASE_URL } from "../utils/apiBaseUrl";
import type { StoreOffer } from "../utils/quantityOffer";

/** Oferta destacada del hero, tal como la manda GET /api/plantas/ofertas/destacada. */
export interface FeaturedOffer {
  plantId: number;
  nombre: string;
  familia: string | null;
  imagen: string | null;
  precio: number;
  discount: number;
  oferta: StoreOffer;
}

/** undefined mientras carga, null si no hay ninguna destacada disponible. */
export function useFeaturedOffer(): FeaturedOffer | null | undefined {
  const [offer, setOffer] = useState<FeaturedOffer | null | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();
    axios
      .get<FeaturedOffer | null>(`${API_BASE_URL}/api/plantas/ofertas/destacada`, { signal: controller.signal })
      .then(({ data }) => setOffer(data ?? null))
      .catch((error: unknown) => {
        if (!axios.isCancel(error)) setOffer(null);
      });
    return () => controller.abort();
  }, []);

  return offer;
}
