import axios from "axios";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { FormSkeleton, Notice } from "../../Components/common";
import ComboForm, { type PlantOption } from "../../Components/admin/ComboForm";
import { API_BASE_URL } from "../../utils/apiBaseUrl";
import type { ComboAdmin } from "../../utils/combos";

/** Alta (/admin/combos/nuevo) y edición (/admin/combos/:id/editar) de un combo. */
export default function ComboEditor() {
  const { id } = useParams();
  return <Editor key={id ?? "nuevo"} id={id ?? null} />;
}

function Editor({ id }: { id: string | null }) {
  const [combo, setCombo] = useState<ComboAdmin | null>(null);
  const [plants, setPlants] = useState<PlantOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const options = { withCredentials: true, signal: controller.signal };
    Promise.all([
      axios.get<PlantOption[]>(`${API_BASE_URL}/api/productos/inventario`, options),
      id ? axios.get<ComboAdmin>(`${API_BASE_URL}/api/productos/combos/${encodeURIComponent(id)}`, options) : null,
    ])
      .then(([inventory, saved]) => {
        setPlants(inventory.data);
        setCombo(saved?.data ?? null);
      })
      .catch((requestError) => {
        if (axios.isCancel(requestError)) return;
        setError(
          axios.isAxiosError(requestError) && requestError.response?.status === 404
            ? "No se encontró el combo."
            : "No se pudo cargar el combo. Intentá nuevamente.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  return (
    <main className="min-h-svh bg-bg-dark px-4 pb-32 pt-4 font-Manrope text-black sm:px-6 lg:h-svh lg:min-h-0 lg:overflow-y-auto lg:overscroll-y-contain lg:px-6 lg:py-5">
      <div className="mx-auto w-full max-w-2xl lg:mx-0 lg:max-w-[86.4rem]">
        {loading && <FormSkeleton label="Cargando combo..." />}
        {error && <Notice>{error}</Notice>}
        {!loading && !error && <ComboForm initialCombo={combo} plants={plants} />}
      </div>
    </main>
  );
}
