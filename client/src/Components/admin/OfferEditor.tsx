import axios from "axios";
import { useState, type KeyboardEvent } from "react";
import { toast } from "react-toastify";
import { API_BASE_URL } from "../../utils/apiBaseUrl";
import {
  offerMoney,
  offerStatus,
  type OfferConfig,
  type OfferInput,
} from "../../utils/offers";
import { discountedUnit } from "../../utils/quantityOffer";
import Notice from "../common/Notice";
import { MAX_UNITS_PER_PLANT } from "../../utils/orderLimits";

const inputClass =
  "w-full min-w-0 min-h-12 border border-black/50 rounded-lg bg-bg-dark px-4 py-2 text-base lg:min-h-0 lg:rounded-sm lg:border-alt-dark/40 lg:bg-bg-light lg:px-3 lg:text-sm focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

type Form = { cantidad: string; precio: string; cupo: string; hasta: string; activa: boolean; destacada: boolean };

const formFrom = (offer: OfferConfig | null): Form => ({
  cantidad: String(offer?.cantidad ?? 3),
  precio: offer ? String(offer.precio) : "",
  cupo: offer?.cupo === null || offer?.cupo === undefined ? "" : String(offer.cupo),
  hasta: offer?.hasta ?? "",
  activa: offer?.activa ?? true,
  destacada: offer?.destacada ?? false,
});

const errorMessage = (error: unknown, fallback: string) =>
  axios.isAxiosError(error) && typeof error.response?.data?.error === "string" ? error.response.data.error : fallback;

/**
 * Oferta por cantidad de una planta ("3 por $18.000"). Se guarda aparte del
 * resto del formulario, con su propio botón: no hace falta "Guardar cambios".
 */
export default function OfferEditor({
  plantId,
  precio,
  discount,
  initialOffer,
}: {
  plantId: number;
  precio: number;
  discount: number;
  initialOffer: OfferConfig | null;
}) {
  const [offer, setOffer] = useState(initialOffer);
  const [form, setForm] = useState(() => formFrom(initialOffer));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const unit = discountedUnit(precio, discount);
  const quantity = Number(form.cantidad);
  const packPrice = Number(form.precio);
  const regular = unit * quantity;
  const preview = quantity >= 2 && packPrice > 0 && packPrice < regular;
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setError(null);
    if (!Number.isInteger(quantity) || quantity < 2 || quantity > MAX_UNITS_PER_PLANT) {
      return setError(`La cantidad tiene que estar entre 2 y ${MAX_UNITS_PER_PLANT}.`);
    }
    if (!(packPrice > 0)) return setError("Ingresá el precio del pack.");
    if (form.cupo !== "" && (!Number.isInteger(Number(form.cupo)) || Number(form.cupo) < 0)) {
      return setError("El cupo tiene que ser un entero, o vacío para no limitarlo.");
    }
    const body: OfferInput = {
      cantidad: quantity,
      precio: packPrice,
      activa: form.activa,
      destacada: form.destacada,
      hasta: form.hasta || null,
      cupo: form.cupo === "" ? null : Number(form.cupo),
    };
    setSaving(true);
    try {
      const { data } = await axios.put<{ ofertaConfig: OfferConfig | null }>(
        `${API_BASE_URL}/api/productos/${plantId}/oferta`,
        body,
        { withCredentials: true },
      );
      setOffer(data.ofertaConfig);
      setForm(formFrom(data.ofertaConfig));
      toast.success("Oferta guardada.");
    } catch (saveError) {
      setError(errorMessage(saveError, "No se pudo guardar la oferta."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setError(null);
    setSaving(true);
    try {
      await axios.delete(`${API_BASE_URL}/api/productos/${plantId}/oferta`, { withCredentials: true });
      setOffer(null);
      setForm(formFrom(null));
      toast.success("Oferta quitada.");
    } catch (removeError) {
      setError(errorMessage(removeError, "No se pudo quitar la oferta."));
    } finally {
      setSaving(false);
    }
  };

  // Enter dentro de la oferta guarda la oferta, no el formulario del producto.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" && (event.target as HTMLElement).tagName === "INPUT") {
      event.preventDefault();
      void save();
    }
  };

  const status = offer && offerStatus(offer);

  return (
    <div className="flex flex-col gap-4" onKeyDown={onKeyDown}>
      <p className="text-xs text-black/70">
        Por ejemplo, 3 por $18.000. En el carrito se aplica sola al llegar a la cantidad, y lo que sobra se cobra al precio normal
        ({offerMoney.format(unit)} c/u). Se guarda con su propio botón.
      </p>
      {status && (
        <p className={`text-sm ${status.tone === "ok" ? "text-primary-dark" : "text-cancel"}`} aria-live="polite">
          {status.label}
          {offer?.cupo !== null && offer?.cupo !== undefined && ` · quedan ${offer.cupo} packs`}
        </p>
      )}
      <div className="grid grid-cols-2 gap-4">
        <label className="flex min-w-0 flex-col gap-2 text-sm">
          Cantidad
          <input type="number" min={2} max={MAX_UNITS_PER_PLANT} step={1} inputMode="numeric" value={form.cantidad}
            onChange={(event) => set("cantidad", event.target.value)} className={inputClass} />
        </label>
        <label className="flex min-w-0 flex-col gap-2 text-sm">
          Precio del pack
          <input type="number" min={1} step="0.01" inputMode="decimal" value={form.precio} placeholder="18000"
            onChange={(event) => set("precio", event.target.value)} className={inputClass} />
        </label>
        <label className="flex min-w-0 flex-col gap-2 text-sm">
          Cupo de packs
          <input type="number" min={0} step={1} inputMode="numeric" value={form.cupo} placeholder="Sin límite"
            onChange={(event) => set("cupo", event.target.value)} className={inputClass} />
        </label>
        <label className="flex min-w-0 flex-col gap-2 text-sm">
          Hasta (opcional)
          <input type="date" value={form.hasta} onChange={(event) => set("hasta", event.target.value)} className={inputClass} />
        </label>
      </div>
      <p className="text-xs text-black/70">
        Sin cupo, la oferta dura mientras haya stock. Con cupo, se termina cuando se venden esos packs.
      </p>
      {preview && (
        <p className="rounded-sm bg-primary/20 px-3 py-2 text-sm text-primary-darkest">
          Llevando {quantity} pagás {offerMoney.format(packPrice)} en vez de {offerMoney.format(regular)} (ahorro{" "}
          {offerMoney.format(regular - packPrice)}).
        </p>
      )}
      <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={form.activa} onChange={(event) => set("activa", event.target.checked)}
            className="h-5 w-5 accent-primary-dark" />
          Activa
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={form.destacada} onChange={(event) => set("destacada", event.target.checked)}
            className="h-5 w-5 accent-primary-dark" />
          Mostrar en el inicio de la tienda
        </label>
      </div>
      {error && <Notice>{error}</Notice>}
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" onClick={() => void save()} disabled={saving}
          className="min-h-12 cursor-pointer rounded-lg bg-primary-dark px-5 font-Outfit text-lg font-light text-bg-light shadow-sm transition hover:bg-primary-darkest disabled:opacity-50 lg:min-h-10 lg:rounded-sm">
          {saving ? "Guardando..." : offer ? "Guardar oferta" : "Crear oferta"}
        </button>
        {offer && (
          <button type="button" onClick={() => void remove()} disabled={saving}
            className="cursor-pointer text-sm text-cancel underline disabled:opacity-50">
            Quitar oferta
          </button>
        )}
      </div>
    </div>
  );
}
