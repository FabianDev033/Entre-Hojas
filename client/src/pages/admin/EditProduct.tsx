import axios from "axios";
import { useEffect, useState } from "react";
import { FormSkeleton } from "../../Components/common";
import { useParams } from "react-router-dom";
import ProductForm, { type Plant } from "../../Components/admin/ProductForm";
import { API_BASE_URL } from "../../utils/apiBaseUrl";

export default function EditProduct() {
  const { id } = useParams();
  return <ProductEditor key={id} id={id ?? ""} />;
}

function ProductEditor({ id }: { id: string }) {
  const [plant, setPlant] = useState<Plant | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    axios
      .get<Plant>(
        `${API_BASE_URL}/api/productos/${encodeURIComponent(id ?? "")}/edicion`,
        {
          withCredentials: true,
          signal: controller.signal,
        },
      )
      .then(({ data }) => setPlant(data))
      .catch((requestError) => {
        if (!axios.isCancel(requestError)) {
          setError(
            axios.isAxiosError(requestError) &&
              requestError.response?.status === 404
              ? "No se encontró la planta."
              : "No se pudo cargar el producto. Intentá nuevamente.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  return (
    <main className="min-h-svh bg-bg-dark px-4 pb-32 pt-4 font-Manrope text-black sm:px-6 lg:h-svh lg:min-h-0 lg:overflow-y-auto lg:overscroll-y-contain lg:px-6 lg:py-5">
      <div className="mx-auto w-full max-w-2xl lg:mx-0 lg:max-w-[86.4rem]">
        {loading && <FormSkeleton label="Cargando producto..." />}
        {error && (
          <p role="alert" className="text-cancel">
            {error}
          </p>
        )}
        {!loading && plant && (
          <ProductForm key={plant.id} initialPlant={plant} />
        )}
      </div>
    </main>
  );
}
