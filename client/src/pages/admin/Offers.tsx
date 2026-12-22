import axios from "axios";
import { useCallback, useEffect, useState } from "react";
import { AdminListSkeleton, Notice } from "../../Components/common";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { Pen, Star } from "../../assets/icons";
import { API_BASE_URL } from "../../utils/apiBaseUrl";
import {
  offerMoney,
  offerStatus,
  offerTitle,
  shortDate,
  toOfferInput,
  type OfferConfig,
  type OfferInput,
} from "../../utils/offers";
import { discountedUnit } from "../../utils/quantityOffer";

type OfferRow = {
  plantId: number;
  nombre: string;
  familia: string | null;
  precio: number;
  discount: number;
  stock: number;
  habilitado: boolean;
  visible: boolean;
  oferta: OfferConfig;
};

const listOffers = () =>
  axios.get<OfferRow[]>(`${API_BASE_URL}/api/productos/ofertas`, { withCredentials: true });

/** Todas las ofertas por cantidad: prender o pausar, elegir la del inicio e ir a editarlas. */
export default function Offers() {
  const [rows, setRows] = useState<OfferRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);

  const reload = useCallback(async () => {
    setRows((await listOffers()).data);
  }, []);

  useEffect(() => {
    let active = true;
    listOffers()
      .then(({ data }) => active && setRows(data))
      .catch(() => active && setError("No se pudieron cargar las ofertas."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const update = async (row: OfferRow, changes: Partial<OfferInput>, message: string) => {
    setSavingId(row.plantId);
    try {
      await axios.put(
        `${API_BASE_URL}/api/productos/${row.plantId}/oferta`,
        { ...toOfferInput(row.oferta), ...changes },
        { withCredentials: true },
      );
      // Destacar una saca la marca a las demás: se recarga la lista entera.
      await reload();
      toast.success(message);
    } catch (updateError) {
      toast.error(
        axios.isAxiosError(updateError) && typeof updateError.response?.data?.error === "string"
          ? updateError.response.data.error
          : "No se pudo actualizar la oferta.",
      );
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pb-8 pt-4 font-Manrope text-black sm:px-6 lg:h-svh lg:overflow-y-auto lg:pt-8">
      <header>
        <h1 className="font-Outfit text-3xl font-medium">Ofertas</h1>
        <p className="mt-1 text-sm text-black/70">
          Ofertas por cantidad, como 3 por $18.000. Se crean y se editan desde el editor de cada planta. La destacada
          aparece en el inicio de la tienda.
        </p>
      </header>

      {loading && <AdminListSkeleton label="Cargando ofertas..." rows={3} thumb />}
      {error && <Notice>{error}</Notice>}
      {!loading && !error && rows.length === 0 && (
        <p className="rounded-2xl bg-bg-light p-6 text-center text-black/70 shadow-sm">
          Todavía no hay ofertas. Entrá a una planta desde Productos y completá "Oferta por cantidad".
        </p>
      )}

      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {rows.map((row) => {
          const { oferta } = row;
          const status = offerStatus(oferta);
          const regular = discountedUnit(row.precio, row.discount) * oferta.cantidad;
          const busy = savingId === row.plantId;
          const warnings = [
            !row.visible && "planta oculta",
            !row.habilitado && "planta deshabilitada",
            row.stock < oferta.cantidad && `stock ${row.stock}`,
          ].filter(Boolean);
          return (
            <li key={row.plantId} className="flex flex-col gap-4 rounded-2xl bg-bg-light p-4 shadow-sm">
              <div className="flex items-start gap-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-Outfit text-xl">{[row.familia, row.nombre].filter(Boolean).join(" ")}</p>
                  <p className="text-sm text-black/70">
                    <span className="font-medium text-black">{offerTitle(oferta)}</span>
                    <span className="ml-2 line-through">{offerMoney.format(regular)}</span>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  aria-pressed={oferta.destacada}
                  aria-label={oferta.destacada ? `Quitar ${row.nombre} del inicio` : `Mostrar ${row.nombre} en el inicio`}
                  title={oferta.destacada ? "Destacada en el inicio" : "Destacar en el inicio"}
                  onClick={() =>
                    void update(
                      row,
                      { destacada: !oferta.destacada },
                      oferta.destacada ? "La oferta ya no está en el inicio." : "Oferta destacada en el inicio.",
                    )
                  }
                  className={`flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full transition hover:bg-mauve/40 disabled:opacity-50 ${oferta.destacada ? "text-plum" : "text-black/40"}`}>
                  <Star aria-hidden="true" className={`h-6 w-6 ${oferta.destacada ? "fill-current" : ""}`} />
                </button>
                <Link
                  to={`/admin/productos/${row.plantId}/editar`}
                  aria-label={`Editar ${row.nombre}`}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-plum transition hover:bg-mauve/40">
                  <Pen aria-hidden="true" className="h-5 w-5" />
                </Link>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <span className={status.tone === "ok" ? "text-primary-dark" : "text-cancel"}>{status.label}</span>
                <span className="text-black/70">
                  {oferta.cupo === null ? "Sin cupo" : `Quedan ${oferta.cupo} packs`}
                </span>
                {oferta.hasta && <span className="text-black/70">Hasta el {shortDate(oferta.hasta)}</span>}
                {warnings.length > 0 && <span className="text-cancel">Ojo: {warnings.join(", ")}</span>}
                <label className="ml-auto flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={oferta.activa}
                    disabled={busy}
                    onChange={(event) =>
                      void update(
                        row,
                        { activa: event.target.checked },
                        event.target.checked ? "Oferta activada." : "Oferta pausada.",
                      )
                    }
                    className="h-5 w-5 accent-primary-dark"
                  />
                  Activa
                </label>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
