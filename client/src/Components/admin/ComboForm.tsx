import axios from "axios";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { Add, Arrow2, Subtract, Trash } from "../../assets/icons";
import { useIsDesktop } from "../../hooks/useMediaQuery";
import { API_BASE_URL } from "../../utils/apiBaseUrl";
import { comboStatus, plantName, type ComboAdmin, type ComboInput } from "../../utils/combos";
import { compressImage } from "../../utils/compressImage";
import { offerMoney } from "../../utils/offers";
import { discountedUnit } from "../../utils/quantityOffer";
import { productImageUrl } from "../../utils/productImage";
import ComboCollage from "../common/ComboCollage";
import Notice from "../common/Notice";
import FormSection from "./FormSection";
import { MAX_UNITS_PER_PLANT } from "../../utils/orderLimits";
import { shortName } from "../../utils/shortName";

const inputClass =
  "w-full min-w-0 min-h-12 border border-black/50 rounded-lg bg-bg-dark px-4 py-2 text-base lg:min-h-0 lg:rounded-sm lg:border-alt-dark/40 lg:bg-bg-light lg:px-3 lg:text-sm focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";
const iconButton =
  "flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition hover:bg-mauve/40 disabled:cursor-default disabled:opacity-40";
const acceptedImage = (file: File) =>
  ["image/jpeg", "image/png", "image/webp"].includes(file.type) && file.size > 0 && file.size <= 5 * 1024 * 1024;

/** Planta del inventario del panel, para elegir las del combo. */
export interface PlantOption {
  id: number;
  nombre: string;
  categoria: string | null;
  stock: number;
  precio: number;
  discount: number;
  habilitado: boolean;
  visible: boolean;
  imagen: string | null;
}

type Item = { plantId: number; cantidad: number };
type Form = {
  nombre: string;
  descripcion: string;
  precio: string;
  cupo: string;
  hasta: string;
  visible: boolean;
  destacado: boolean;
};
type Pending = { file: File; preview: string };

const formFrom = (combo: ComboAdmin | null): Form => ({
  nombre: combo?.nombre ?? "",
  descripcion: combo?.descripcion ?? "",
  precio: combo ? String(combo.precio) : "",
  cupo: combo?.cupo === null || combo?.cupo === undefined ? "" : String(combo.cupo),
  hasta: combo?.hasta ?? "",
  visible: combo?.visible ?? true,
  destacado: combo?.destacado ?? false,
});

const errorMessage = (error: unknown, fallback: string) =>
  axios.isAxiosError(error) && typeof error.response?.data?.error === "string" ? error.response.data.error : fallback;

/**
 * Editor de un combo: datos, plantas con su cantidad, cupo, fecha, portada
 * opcional y galería. Todo se guarda junto con "Guardar".
 */
export default function ComboForm({ initialCombo, plants }: { initialCombo: ComboAdmin | null; plants: PlantOption[] }) {
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();
  const [combo, setCombo] = useState(initialCombo);
  const [form, setForm] = useState(() => formFrom(initialCombo));
  const [items, setItems] = useState<Item[]>(
    () => initialCombo?.plantas.map((plant) => ({ plantId: plant.plantId, cantidad: plant.cantidad })) ?? [],
  );
  const [search, setSearch] = useState("");
  const [removedIds, setRemovedIds] = useState<number[]>([]);
  const [pendingImages, setPendingImages] = useState<Pending[]>([]);
  const [pendingCover, setPendingCover] = useState<Pending | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const previews = useRef(new Set<string>());
  const isCreating = combo === null;

  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const byId = useMemo(() => new Map(plants.map((plant) => [plant.id, plant])), [plants]);
  const chosen = items.flatMap((item) => {
    const plant = byId.get(item.plantId);
    return plant ? [{ ...item, plant }] : [];
  });
  const looseTotal = chosen.reduce((total, { plant, cantidad }) => total + discountedUnit(plant.precio, plant.discount) * cantidad, 0);
  const price = Number(form.precio);
  const available = chosen.length
    ? Math.min(...chosen.map(({ plant, cantidad }) => (plant.habilitado ? Math.floor(Math.max(plant.stock, 0) / cantidad) : 0)))
    : 0;
  const results = search.trim()
    ? plants
        .filter((plant) => !items.some((item) => item.plantId === plant.id))
        .filter((plant) => plantName({ familia: plant.categoria, nombre: plant.nombre }).toLowerCase().includes(search.trim().toLowerCase()))
        .slice(0, 8)
    : [];
  const currentCover = combo?.portadaId && !removedIds.includes(combo.portadaId) ? combo.portada : null;
  const gallery = (combo?.imagenes ?? []).filter((image) => !removedIds.includes(image.id));
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((current) => ({ ...current, [key]: value }));

  const addPlant = (plant: PlantOption) => {
    setItems((current) => [...current, { plantId: plant.id, cantidad: 1 }]);
    setSearch("");
  };
  const setQuantity = (plantId: number, cantidad: number) =>
    setItems((current) => current.map((item) => (item.plantId === plantId ? { ...item, cantidad } : item)));
  const removePlant = (plantId: number) => setItems((current) => current.filter((item) => item.plantId !== plantId));

  const track = (file: File): Pending => {
    const preview = URL.createObjectURL(file);
    previews.current.add(preview);
    return { file, preview };
  };
  const forget = (pending: Pending) => {
    URL.revokeObjectURL(pending.preview);
    previews.current.delete(pending.preview);
  };

  const addImages = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    setError(null);
    if (files.some((file) => !acceptedImage(file))) return setError("Usá imágenes JPG, PNG o WebP de hasta 5 MB cada una.");
    if (pendingImages.length + files.length > 10) return setError("Podés agregar hasta 10 imágenes por guardado.");
    setPendingImages((current) => [...current, ...files.map(track)]);
  };

  const chooseCover = (event: ChangeEvent<HTMLInputElement>) => {
    const [file] = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!file) return;
    if (!acceptedImage(file)) return setError("Usá una imagen JPG, PNG o WebP de hasta 5 MB.");
    if (pendingCover) forget(pendingCover);
    setPendingCover(track(file));
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!form.nombre.trim()) return setError("Poné un nombre al combo.");
    if (!(price > 0)) return setError("Ingresá el precio del combo.");
    if (items.reduce((units, item) => units + item.cantidad, 0) < 2) {
      return setError("Un combo necesita al menos dos plantas, o una planta con cantidad 2 o más.");
    }
    if (form.cupo !== "" && (!Number.isInteger(Number(form.cupo)) || Number(form.cupo) < 0)) {
      return setError("El cupo tiene que ser un entero, o vacío para no limitarlo.");
    }
    const datos: ComboInput = {
      nombre: form.nombre.trim(),
      descripcion: form.descripcion.trim() || null,
      precio: price,
      visible: form.visible,
      destacado: form.destacado,
      hasta: form.hasta || null,
      cupo: form.cupo === "" ? null : Number(form.cupo),
      plantas: items,
      imagenesEliminadas: removedIds,
    };
    const body = new FormData();
    body.append("datos", JSON.stringify(datos));
    setSaving(true);
    try {
      for (const { file } of pendingImages) body.append("imagenes", await compressImage(file));
      if (pendingCover) body.append("miniatura", await compressImage(pendingCover.file));
      const { data } = isCreating
        ? await axios.post<ComboAdmin>(`${API_BASE_URL}/api/productos/combos`, body, { withCredentials: true })
        : await axios.patch<ComboAdmin>(`${API_BASE_URL}/api/productos/combos/${combo.id}`, body, { withCredentials: true });
      toast.success(isCreating ? "Combo creado." : "Cambios guardados.");
      if (isCreating) {
        navigate("/admin/combos");
        return;
      }
      setCombo(data);
      setForm(formFrom(data));
      setRemovedIds([]);
      pendingImages.forEach(forget);
      setPendingImages([]);
      if (pendingCover) forget(pendingCover);
      setPendingCover(null);
    } catch (saveError) {
      setError(errorMessage(saveError, isCreating ? "No se pudo crear el combo." : "No se pudieron guardar los cambios."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!combo) return;
    setSaving(true);
    try {
      await axios.delete(`${API_BASE_URL}/api/productos/combos/${combo.id}`, { withCredentials: true });
      toast.success(`Combo borrado: ${shortName(combo.nombre)}`);
      navigate("/admin/combos");
    } catch (removeError) {
      setError(errorMessage(removeError, "No se pudo borrar el combo."));
      setSaving(false);
    }
  };

  const status = combo && comboStatus(combo);
  const previewPlants = chosen.map(({ plant }) => ({ plantId: plant.id, nombre: plant.nombre, imagen: plant.imagen }));
  const back = () => navigate("/admin/combos");

  return (
    <form className="@container" onSubmit={(event) => void save(event)}>
      <header className="mb-6 flex items-start gap-4">
        {!isDesktop && (
          <button type="button" aria-label="Volver a combos" onClick={back}
            className="-ml-2 flex h-12 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-mauve/40">
            <Arrow2 aria-hidden="true" className="h-5 w-5 rotate-180" />
          </button>
        )}
        <div>
          <h1 className="font-Outfit text-3xl font-medium">{isCreating ? "Nuevo combo" : "Editar combo"}</h1>
          <p className="mt-1 text-sm text-black/60">
            {combo ? `ID ${combo.id} · ${combo.nombre}` : "Elegí las plantas, el precio y, si querés, una portada."}
          </p>
          {status && (
            <p className={`mt-1 text-sm ${status.tone === "ok" ? "text-primary-dark" : "text-cancel"}`}>{status.label}</p>
          )}
        </div>
      </header>

      <fieldset disabled={saving} className="grid min-w-0 gap-6 disabled:opacity-70 lg:gap-8 @3xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6 lg:gap-8">
          <FormSection title="Datos del combo" collapsible={false}>
            <label className="flex flex-col gap-1 text-sm">
              Nombre
              <input value={form.nombre} onChange={(event) => set("nombre", event.target.value)} required maxLength={100}
                placeholder="Combo navidad" className={inputClass} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Descripción (opcional)
              <textarea value={form.descripcion} onChange={(event) => set("descripcion", event.target.value)} rows={3}
                className={`${inputClass} resize-y`} />
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label className="flex min-w-0 flex-col gap-1 text-sm">
                Precio del combo
                <input type="number" min={1} step="0.01" inputMode="decimal" value={form.precio} placeholder="24000"
                  onChange={(event) => set("precio", event.target.value)} className={inputClass} />
              </label>
              <div className="flex min-w-0 flex-col justify-end gap-1 text-sm text-black/70">
                {chosen.length > 0 && <span>Por separado {offerMoney.format(looseTotal)}</span>}
                {price > 0 && looseTotal > price && (
                  <span className="text-primary-dark">Ahorro {offerMoney.format(looseTotal - price)}</span>
                )}
              </div>
              <label className="flex min-w-0 flex-col gap-1 text-sm">
                Cupo (opcional)
                <input type="number" min={0} step={1} inputMode="numeric" value={form.cupo} placeholder="Sin límite"
                  onChange={(event) => set("cupo", event.target.value)} className={inputClass} />
              </label>
              <label className="flex min-w-0 flex-col gap-1 text-sm">
                Hasta (opcional)
                <input type="date" value={form.hasta} onChange={(event) => set("hasta", event.target.value)} className={inputClass} />
              </label>
            </div>
            <p className="text-xs text-black/70">
              Sin cupo, el combo se vende mientras alcance el stock de sus plantas. Con cupo, se termina al vender esa cantidad.
              Pasada la fecha, deja de verse.
            </p>
            <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={form.visible} onChange={(event) => set("visible", event.target.checked)}
                  className="h-5 w-5 accent-primary-dark" />
                Visible en la tienda
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={form.destacado} onChange={(event) => set("destacado", event.target.checked)}
                  className="h-5 w-5 accent-primary-dark" />
                Mostrar en el inicio de la tienda
              </label>
            </div>
          </FormSection>

          <FormSection title="Plantas del combo" collapsible={false}>
            {chosen.length === 0 && <p className="text-sm text-black/70">Buscá y agregá al menos dos plantas.</p>}
            <ul className="flex flex-col gap-2">
              {chosen.map(({ plant, cantidad }) => (
                <li key={plant.id} className="flex items-center gap-3 rounded-lg bg-bg-light p-2 shadow-sm">
                  <div className="size-12 shrink-0 overflow-hidden rounded-lg bg-bg-order">
                    {plant.imagen && <img src={productImageUrl(plant.imagen)} alt="" className="h-full w-full object-contain" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{plantName({ familia: plant.categoria, nombre: plant.nombre })}</p>
                    <p className={`text-xs ${plant.habilitado && plant.stock >= cantidad ? "text-black/60" : "text-cancel"}`}>
                      {plant.habilitado ? `Stock ${plant.stock}` : "Deshabilitada"}
                      {!plant.visible && " · oculta (solo en combo)"}
                    </p>
                  </div>
                  <button type="button" aria-label={`Una ${plant.nombre} menos`} disabled={cantidad <= 1}
                    onClick={() => setQuantity(plant.id, cantidad - 1)} className={iconButton}>
                    <Subtract aria-hidden="true" className="h-4 w-4" />
                  </button>
                  <span aria-live="polite" className="w-6 text-center font-Outfit text-lg">{cantidad}</span>
                  <button type="button" aria-label={`Una ${plant.nombre} más`} disabled={cantidad >= MAX_UNITS_PER_PLANT}
                    onClick={() => setQuantity(plant.id, cantidad + 1)} className={iconButton}>
                    <Add aria-hidden="true" className="h-4 w-4" />
                  </button>
                  <button type="button" aria-label={`Quitar ${plant.nombre} del combo`} onClick={() => removePlant(plant.id)}
                    className={`${iconButton} text-cancel`}>
                    <Trash aria-hidden="true" className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
            {items.length < 10 && (
              <div className="relative">
                <label className="flex flex-col gap-1 text-sm">
                  Agregar planta
                  <input type="search" value={search} onChange={(event) => setSearch(event.target.value)}
                    placeholder="Buscar por nombre o familia" className={inputClass} />
                </label>
                {results.length > 0 && (
                  <ul className="mt-2 flex flex-col overflow-hidden rounded-lg bg-bg-light shadow-md">
                    {results.map((plant) => (
                      <li key={plant.id}>
                        <button type="button" onClick={() => addPlant(plant)}
                          className="flex min-h-12 w-full cursor-pointer items-center gap-3 px-3 py-2 text-left hover:bg-mauve/30">
                          <span className="size-8 shrink-0 overflow-hidden rounded bg-bg-order">
                            {plant.imagen && <img src={productImageUrl(plant.imagen)} alt="" className="h-full w-full object-contain" />}
                          </span>
                          <span className="min-w-0 flex-1 truncate">{plantName({ familia: plant.categoria, nombre: plant.nombre })}</span>
                          <span className="text-xs text-black/60">
                            {plant.visible ? `stock ${plant.stock}` : `oculta · stock ${plant.stock}`}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {chosen.length > 0 && (
              <p className="text-sm text-black/70">
                Con el stock de hoy alcanza para {available} {available === 1 ? "combo" : "combos"}. Si una planta se queda sin
                stock o se deshabilita, el combo se ve "Sin stock".
              </p>
            )}
          </FormSection>
        </div>

        <FormSection title="Imágenes" collapsible={false}>
          <div className="flex items-center gap-4 rounded-sm bg-bg-light p-4 shadow-sm">
            <div className="size-28 shrink-0 overflow-hidden rounded-sm">
              {pendingCover ? (
                <img src={pendingCover.preview} alt="Nueva portada" className="h-full w-full object-cover" />
              ) : (
                <ComboCollage name={form.nombre || "Combo"} cover={currentCover} plants={previewPlants} />
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <p className="font-Outfit text-lg">Portada</p>
              <p className="text-xs text-black/70">
                {pendingCover
                  ? "Nueva portada: se aplica al guardar."
                  : currentCover
                    ? "Portada propia de la tarjeta."
                    : "Sin portada, la tarjeta muestra un collage con las fotos de las plantas."}
              </p>
              <div className="flex flex-wrap gap-4 text-sm">
                <label className="cursor-pointer text-alt-dark underline">
                  {pendingCover || currentCover ? "Cambiar" : "Subir portada"}
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseCover}
                    aria-label="Elegir portada" className="sr-only" />
                </label>
                {pendingCover ? (
                  <button type="button" onClick={() => { forget(pendingCover); setPendingCover(null); }}
                    className="cursor-pointer text-cancel underline">
                    Descartar
                  </button>
                ) : (
                  currentCover && combo?.portadaId && (
                    <button type="button" onClick={() => setRemovedIds((current) => [...current, combo.portadaId!])}
                      className="cursor-pointer text-cancel underline">
                      Usar collage
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
          <p className="font-Outfit text-lg">Galería de la ficha (opcional)</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {gallery.map((image) => (
              <figure key={image.id} className="relative min-w-0 rounded-sm bg-bg-light shadow-sm">
                <img src={productImageUrl(image.url)} alt={`Foto ${image.id} del combo`} className="aspect-square w-full rounded-sm object-cover" />
                <button type="button" aria-label={`Quitar foto ${image.id}`}
                  onClick={() => setRemovedIds((current) => [...current, image.id])}
                  className="absolute right-2 top-2 cursor-pointer rounded-sm bg-bg-light p-2 text-cancel shadow-sm">
                  <Trash className="h-4 w-4" />
                </button>
              </figure>
            ))}
            {pendingImages.map((pending) => (
              <figure key={pending.preview} className="relative min-w-0 rounded-sm bg-bg-light shadow-sm">
                <img src={pending.preview} alt={`Vista previa de ${pending.file.name}`} className="aspect-square w-full rounded-t-sm object-cover" />
                <figcaption className="px-2 py-1 text-xs text-primary-dark">Nueva foto</figcaption>
                <button type="button" aria-label={`Quitar ${pending.file.name}`}
                  onClick={() => { forget(pending); setPendingImages((current) => current.filter((item) => item !== pending)); }}
                  className="absolute right-2 top-2 cursor-pointer rounded-sm bg-bg-light p-2 text-cancel shadow-sm">
                  <Trash className="h-4 w-4" />
                </button>
              </figure>
            ))}
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-sm border border-dashed border-alt-dark/50 bg-bg-light text-alt-dark">
              <Add className="h-8 w-8" />
              <span className="text-sm">Agregar fotos</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={addImages}
                aria-label="Agregar fotos" className="sr-only" />
            </label>
          </div>
          {removedIds.length > 0 && (
            <button type="button" onClick={() => setRemovedIds([])} className="cursor-pointer self-start text-sm text-alt-dark underline">
              Deshacer imágenes quitadas ({removedIds.length})
            </button>
          )}
          {combo && (
            <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-black/15 pt-4 text-sm">
              {confirmDelete ? (
                <>
                  <span>¿Borrar {combo.nombre}? Las órdenes que ya lo tienen no cambian.</span>
                  <button type="button" onClick={() => void remove()} className="cursor-pointer font-medium text-cancel underline">
                    Sí, borrar
                  </button>
                  <button type="button" onClick={() => setConfirmDelete(false)} className="cursor-pointer text-alt-dark underline">
                    No
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setConfirmDelete(true)} className="cursor-pointer text-cancel underline">
                  Borrar combo
                </button>
              )}
            </div>
          )}
        </FormSection>
      </fieldset>

      <div className="mt-5 min-h-5 text-sm" aria-live="polite">
        {error && <Notice>{error}</Notice>}
      </div>

      {isDesktop ? (
        <div className="mb-5 mt-3 flex items-center gap-4 font-Outfit">
          <button type="submit" disabled={saving}
            className="cursor-pointer rounded-sm bg-alt-dark px-5 py-2 font-Outfit text-lg font-light text-white shadow-sm disabled:opacity-50">
            {saving ? "Guardando..." : isCreating ? "Crear combo" : "Guardar cambios"}
          </button>
          <button type="button" disabled={saving} onClick={back} className="cursor-pointer text-sm text-alt-dark disabled:opacity-50">
            Cancelar
          </button>
        </div>
      ) : (
        <div className="fixed inset-x-0 bottom-0 z-40 px-2 pb-4 min-[360px]:px-4">
          <div className="mx-auto flex max-w-2xl gap-2 rounded-full bg-nav p-2 shadow-md min-[400px]:gap-4">
            <button type="button" disabled={saving} onClick={back}
              className="h-12 min-w-0 flex-1 cursor-pointer truncate rounded-full border border-plum font-Outfit text-base text-plum disabled:opacity-50 min-[400px]:text-lg">
              Cancelar
            </button>
            <button type="submit" disabled={saving}
              className="h-12 min-w-0 flex-2 cursor-pointer truncate rounded-full bg-plum font-Outfit text-base text-bg-light shadow-sm disabled:opacity-60 min-[400px]:text-lg">
              {saving ? "Guardando..." : isCreating ? "Crear combo" : "Guardar cambios"}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
