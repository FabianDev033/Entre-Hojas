import axios from "axios";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { AdminListSkeleton, ComboCollage, Notice } from "../../Components/common";
import { Add, Eye, EyeOff, Pen, Star } from "../../assets/icons";
import { API_BASE_URL } from "../../utils/apiBaseUrl";
import { blockingPlants, comboContents, comboStatus, plantName, type ComboAdmin } from "../../utils/combos";
import { offerMoney, shortDate } from "../../utils/offers";
import { shortName } from "../../utils/shortName";

const combosUrl = `${API_BASE_URL}/api/productos/combos`;

/** Combos de plantas: verlos de un vistazo, mostrarlos u ocultarlos e ir a editarlos. */
export default function Combos() {
  const [rows, setRows] = useState<ComboAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    axios
      .get<ComboAdmin[]>(combosUrl, { withCredentials: true })
      .then(({ data }) => active && setRows(data))
      .catch(() => active && setError("No se pudieron cargar los combos."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const toggleVisible = async (combo: ComboAdmin) => {
    setSavingId(combo.id);
    try {
      await axios.patch(`${combosUrl}/${combo.id}/visibilidad`, { visible: !combo.visible }, { withCredentials: true });
      // La lista entera vuelve a pedirse: "a la venta" lo decide el servidor.
      setRows((await axios.get<ComboAdmin[]>(combosUrl, { withCredentials: true })).data);
      toast.success(`${combo.visible ? "Oculto" : "Visible"} en la tienda: ${shortName(combo.nombre)}`);
    } catch {
      toast.error("No se pudo cambiar la visibilidad.");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pb-8 pt-4 font-Manrope text-black sm:px-6 lg:h-svh lg:overflow-y-auto lg:pt-8">
      <header className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <h1 className="font-Outfit text-3xl font-medium">Combos</h1>
          <p className="mt-1 text-sm text-black/70">
            Varias plantas juntas a un precio propio, como un combo navidad. Se venden mientras alcance el stock de sus
            plantas; los destacados aparecen en el inicio de la tienda.
          </p>
        </div>
        <Link
          to="/admin/combos/nuevo"
          className="flex min-h-12 shrink-0 items-center gap-2 rounded-lg bg-primary-dark px-5 font-Outfit text-lg font-light text-bg-light shadow-sm transition hover:bg-primary-darkest lg:min-h-10 lg:rounded-sm">
          <Add aria-hidden="true" className="h-5 w-5" />
          Nuevo combo
        </Link>
      </header>

      {loading && <AdminListSkeleton label="Cargando combos..." rows={3} thumb />}
      {error && <Notice>{error}</Notice>}
      {!loading && !error && rows.length === 0 && (
        <p className="rounded-2xl bg-bg-light p-6 text-center text-black/70 shadow-sm">
          Todavía no hay combos. Armá el primero con "Nuevo combo".
        </p>
      )}

      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {rows.map((combo) => {
          const status = comboStatus(combo);
          const blocking = blockingPlants(combo);
          const busy = savingId === combo.id;
          const VisibilityIcon = combo.visible ? Eye : EyeOff;
          return (
            <li key={combo.id} className="flex flex-col gap-4 rounded-2xl bg-bg-light p-4 shadow-sm">
              <div className="flex items-start gap-4">
                <div className="size-20 shrink-0 overflow-hidden rounded-2xl">
                  <ComboCollage name={combo.nombre} cover={combo.portada} plants={combo.plantas} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-Outfit text-xl">
                    <span className="line-clamp-2 break-words">{combo.nombre}</span>
                    {combo.destacado && (
                      <Star aria-label="Destacado en el inicio" className="h-5 w-5 shrink-0 fill-current text-plum" />
                    )}
                  </p>
                  <p className="text-sm text-black/70">
                    <span className="font-medium text-black">{offerMoney.format(combo.precio)}</span>
                    {combo.precioSuelto > combo.precio && (
                      <span className="ml-2 line-through">{offerMoney.format(combo.precioSuelto)}</span>
                    )}
                  </p>
                  <p className="mt-1 line-clamp-2 text-sm text-black/70">{comboContents(combo.plantas)}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <span className={status.tone === "ok" ? "text-primary-dark" : "text-cancel"}>{status.label}</span>
                {combo.cupo !== null && <span className="text-black/70">Cupo: quedan {combo.cupo}</span>}
                {combo.hasta && <span className="text-black/70">Hasta el {shortDate(combo.hasta)}</span>}
                {blocking.length > 0 && (
                  <span className="text-cancel">
                    Ojo: {blocking.map((plant) => `${plantName(plant)} (${plant.habilitado ? `stock ${plant.stock}` : "deshabilitada"})`).join(", ")}
                  </span>
                )}
                <div className="ml-auto flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void toggleVisible(combo)}
                    aria-pressed={!combo.visible}
                    aria-label={combo.visible ? `Ocultar ${combo.nombre} de la tienda` : `Mostrar ${combo.nombre} en la tienda`}
                    title={combo.visible ? "Visible en la tienda" : "Oculto en la tienda"}
                    className={`flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full transition hover:bg-mauve/40 disabled:opacity-50 ${combo.visible ? "text-plum" : "text-cancel"}`}>
                    <VisibilityIcon aria-hidden="true" className="h-5 w-5" />
                  </button>
                  <Link
                    to={`/admin/combos/${combo.id}/editar`}
                    aria-label={`Editar ${combo.nombre}`}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-plum transition hover:bg-mauve/40">
                    <Pen aria-hidden="true" className="h-5 w-5" />
                  </Link>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
