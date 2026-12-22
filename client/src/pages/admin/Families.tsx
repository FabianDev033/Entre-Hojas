import axios from "axios";
import { useEffect, useState, type ChangeEvent } from "react";
import { AdminListSkeleton, Notice } from "../../Components/common";
import { toast } from "react-toastify";
import { LeafCategory } from "../../assets/icons";
import { API_BASE_URL } from "../../utils/apiBaseUrl";
import { compressImage } from "../../utils/compressImage";
import { familyIcon } from "../../utils/familyIcon";
import { productImageUrl } from "../../utils/productImage";
import { shortName } from "../../utils/shortName";

type FamilyRow = { nombre: string; cantidad: number; imagen: string | null };

const imageUrl = (family: string) =>
  `${API_BASE_URL}/api/productos/familias/${encodeURIComponent(family)}/imagen`;

/** Imagen de cada familia para las categorías de la tienda. Las familias salen de las plantas cargadas. */
export default function Families() {
  const [rows, setRows] = useState<FamilyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    axios
      .get<FamilyRow[]>(`${API_BASE_URL}/api/productos/familias`, { withCredentials: true })
      .then(({ data }) => active && setRows(data))
      .catch(() => active && setError("No se pudieron cargar las familias."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const setImage = (nombre: string, imagen: string | null) =>
    setRows((current) => current.map((row) => (row.nombre === nombre ? { ...row, imagen } : row)));

  const failure = (requestError: unknown, fallback: string) =>
    toast.error(
      axios.isAxiosError(requestError) && typeof requestError.response?.data?.error === "string"
        ? requestError.response.data.error
        : fallback,
    );

  const upload = async (row: FamilyRow, event: ChangeEvent<HTMLInputElement>) => {
    const [file] = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size === 0 || file.size > 5 * 1024 * 1024) {
      toast.error("Usá una imagen JPG, PNG o WebP de hasta 5 MB.");
      return;
    }
    setSaving(row.nombre);
    try {
      const body = new FormData();
      body.append("imagen", await compressImage(file));
      const { data } = await axios.put<FamilyRow>(imageUrl(row.nombre), body, { withCredentials: true });
      setImage(row.nombre, data.imagen);
      toast.success(`Imagen guardada: ${shortName(row.nombre)}`);
    } catch (uploadError) {
      failure(uploadError, "No se pudo guardar la imagen.");
    } finally {
      setSaving(null);
    }
  };

  const remove = async (row: FamilyRow) => {
    setSaving(row.nombre);
    try {
      await axios.delete(imageUrl(row.nombre), { withCredentials: true });
      setImage(row.nombre, null);
      toast.success(`Imagen quitada: ${shortName(row.nombre)}`);
    } catch (removeError) {
      failure(removeError, "No se pudo quitar la imagen.");
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pb-8 pt-4 font-Manrope text-black sm:px-6 lg:h-svh lg:overflow-y-auto lg:pt-8">
      <header>
        <h1 className="font-Outfit text-3xl font-medium">Familias</h1>
        <p className="mt-1 text-sm text-black/70">
          La imagen de cada familia se ve en las categorías de la tienda. Sin imagen, se usa el dibujo o la hoja de
          siempre. Las familias salen de las plantas cargadas.
        </p>
      </header>

      {loading && <AdminListSkeleton label="Cargando familias..." rows={4} thumb />}
      {error && <Notice>{error}</Notice>}
      {!loading && !error && rows.length === 0 && (
        <p className="rounded-2xl bg-bg-light p-6 text-center text-black/70 shadow-sm">
          Todavía no hay plantas con familia.
        </p>
      )}

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((row) => {
          const fallback = familyIcon(row.nombre);
          const busy = saving === row.nombre;
          return (
            <li key={row.nombre} className="flex items-center gap-4 rounded-2xl bg-bg-light p-4 shadow-sm">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-bg-order">
                {row.imagen || fallback ? (
                  <img
                    src={row.imagen ? productImageUrl(row.imagen) : fallback}
                    alt={`Imagen de ${row.nombre}`}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <LeafCategory aria-hidden="true" className="h-8 w-8 text-primary-dark" />
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="truncate font-Outfit text-xl">{row.nombre}</p>
                <p className="text-xs text-black/70">
                  {row.cantidad} {row.cantidad === 1 ? "planta" : "plantas"} · {row.imagen ? "imagen propia" : "ícono por defecto"}
                </p>
                <div className="mt-1 flex flex-wrap gap-4 text-sm">
                  <label className={`text-alt-dark underline ${busy ? "pointer-events-none opacity-50" : "cursor-pointer"}`}>
                    {busy ? "Guardando..." : row.imagen ? "Cambiar" : "Subir imagen"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={busy}
                      onChange={(event) => void upload(row, event)}
                      aria-label={`Elegir imagen de ${row.nombre}`}
                      className="sr-only"
                    />
                  </label>
                  {row.imagen && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void remove(row)}
                      className="cursor-pointer text-cancel underline disabled:opacity-50">
                      Quitar
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
