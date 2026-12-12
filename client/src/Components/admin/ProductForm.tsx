import axios from "axios";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import { Add, Arrow2, Trash } from "../../assets/icons";
import { useIsDesktop } from "../../hooks/useMediaQuery";
import FormSection from "./FormSection";
import OfferEditor from "./OfferEditor";
import { offerTitle, type OfferConfig } from "../../utils/offers";
import { LabelBadge } from "../common";
import { productImageUrl } from "../../utils/productImage";
import { compressImage } from "../../utils/compressImage";
import { productLabels } from "../../utils/productLabels";
import { API_BASE_URL } from "../../utils/apiBaseUrl";

const inputClass =
  "w-full min-w-0 min-h-12 border border-black/50 rounded-lg bg-bg-dark px-4 py-2 text-base lg:min-h-0 lg:rounded-sm lg:border-alt-dark/40 lg:bg-bg-light lg:px-3 lg:text-sm focus:outline-none focus:none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";
const textFields = [
  { name: "familia", label: "Familia", maxLength: 100 },
  { name: "origen", label: "Origen", maxLength: 100 },
  { name: "tipo", label: "Tipo", maxLength: 50 },
] as const;
const selectFields = [
  {
    name: "tamano",
    label: "Tamaño",
    options: ["Pequeño", "Mediano", "Grande"],
  },
  {
    name: "iluminacion",
    label: "Iluminación",
    options: ["Poca", "Media", "Mucha"],
  },
  {
    name: "resistencia",
    label: "Resistencia",
    options: ["Poca", "Media", "Mucha"],
  },
  {
    name: "cuidado",
    label: "Cuidados",
    options: ["Fácil", "Medio", "Difícil"],
  },
  { name: "petFriendly", label: "Apta para mascotas", options: ["Sí", "No"] },
] as const satisfies readonly {
  name: keyof Plant;
  label: string;
  options: readonly string[];
}[];

type PlantImage = { id: number; url: string; tipo: string };
export type Plant = {
  id: number;
  nombre: string;
  precio: number;
  discount: number;
  stock: number;
  /** Avisa con este stock o menos (0 = sin aviso). */
  stockMinimo: number;
  habilitado: boolean;
  visible: boolean;
  ventas: number;
  etiqueta: string | null;
  etiquetas: string[];
  familia: string | null;
  origen: string | null;
  tipo: string | null;
  iluminacion: string | null;
  resistencia: string | null;
  tamano: string | null;
  cuidado: string | null;
  petFriendly: boolean | null;
  descripcion: string | null;
  imagenes: PlantImage[];
  /** Solo en edición: la oferta por cantidad completa. */
  ofertaConfig?: OfferConfig | null;
};
type PendingImage = { file: File; preview: string };

function formValues(plant: Plant | null) {
  const selectedValue = (name: (typeof selectFields)[number]["name"]) => {
    const rawValue = plant?.[name];
    const value =
      typeof rawValue === "boolean"
        ? rawValue
          ? "Sí"
          : "No"
        : (rawValue?.trim() ?? "");
    const field = selectFields.find((option) => option.name === name)!;
    return (
      field.options.find(
        (option) =>
          option.localeCompare(value, "es", { sensitivity: "base" }) === 0,
      ) ?? value
    );
  };
  return {
    nombre: plant?.nombre ?? "",
    precio: plant ? String(plant.precio) : "",
    stock: String(plant?.stock ?? 0),
    stockMinimo: String(plant?.stockMinimo ?? 2),
    habilitado: plant?.habilitado ?? true,
    visible: plant?.visible ?? true,
    discount: String(plant?.discount ?? 0),
    etiqueta: plant?.etiqueta ?? "",
    etiquetas: plant?.etiquetas ?? (plant?.etiqueta ? [plant.etiqueta] : []),
    familia: plant?.familia ?? "",
    origen: plant?.origen ?? "",
    tipo: plant?.tipo ?? "",
    iluminacion: selectedValue("iluminacion"),
    resistencia: selectedValue("resistencia"),
    tamano: selectedValue("tamano"),
    cuidado: selectedValue("cuidado"),
    petFriendly: selectedValue("petFriendly"),
    descripcion: plant?.descripcion ?? "",
  };
}

export default function ProductForm({ initialPlant }: { initialPlant?: Plant }) {
  const navigate = useNavigate();
  const [plant, setPlant] = useState(initialPlant ?? null);
  const [form, setForm] = useState(() => formValues(initialPlant ?? null));
  const [removedIds, setRemovedIds] = useState<number[]>([]);
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const [pendingThumbnail, setPendingThumbnail] = useState<PendingImage | null>(null);
  const previews = useRef(new Set<string>());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const isCreating = plant === null;
  const isDesktop = useIsDesktop();
  const collapsible = !isDesktop;
  const visibleImages = (plant?.imagenes ?? []).filter(
    (image) => !removedIds.includes(image.id),
  );
  // La miniatura (tipo "icon") es la de la tarjeta de la tienda; el resto es la galería de la ficha.
  const currentThumbnail = visibleImages.find((image) => image.tipo === "icon");
  const galleryImages = visibleImages.filter((image) => image !== currentThumbnail);
  const thumbnailPreview =
    pendingThumbnail?.preview ??
    productImageUrl((currentThumbnail ?? galleryImages[0])?.url);
  const imageCount = galleryImages.length + pendingImages.length;
  const plural = (count: number, one: string, many: string) =>
    `${count} ${count === 1 ? one : many}`;
  const selectedLabel = productLabels.find(
    (option) => option.value === form.etiqueta,
  );

  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const change = (
    event: ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
    setSaved(false);
  };

  const toggleLabel = (label: string) => {
    setForm((current) => {
      const etiquetas = current.etiquetas.includes(label)
        ? current.etiquetas.filter((value) => value !== label)
        : [...current.etiquetas, label];
      const etiqueta = etiquetas.includes(current.etiqueta)
        ? current.etiqueta
        : (etiquetas[0] ?? "");
      return { ...current, etiquetas, etiqueta };
    });
    setSaved(false);
  };

  const addImages = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    setError(null);
    if (
      files.some(
        (file) =>
          !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
          file.size === 0 ||
          file.size > 5 * 1024 * 1024,
      )
    ) {
      setError("Usá imágenes JPG, PNG o WebP de hasta 5 MB cada una.");
      return;
    }
    if (pendingImages.length + files.length > 10) {
      setError("Podés agregar hasta 10 imágenes por guardado.");
      return;
    }
    const additions = files.map((file) => {
      const preview = URL.createObjectURL(file);
      previews.current.add(preview);
      return { file, preview };
    });
    setPendingImages((current) => [...current, ...additions]);
    setSaved(false);
  };

  const chooseThumbnail = (event: ChangeEvent<HTMLInputElement>) => {
    const [file] = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!file) return;
    setError(null);
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size === 0 ||
      file.size > 5 * 1024 * 1024
    ) {
      setError("Usá una imagen JPG, PNG o WebP de hasta 5 MB.");
      return;
    }
    if (pendingThumbnail) {
      URL.revokeObjectURL(pendingThumbnail.preview);
      previews.current.delete(pendingThumbnail.preview);
    }
    const preview = URL.createObjectURL(file);
    previews.current.add(preview);
    setPendingThumbnail({ file, preview });
    setSaved(false);
  };

  const discardPendingThumbnail = () => {
    if (!pendingThumbnail) return;
    URL.revokeObjectURL(pendingThumbnail.preview);
    previews.current.delete(pendingThumbnail.preview);
    setPendingThumbnail(null);
    setSaved(false);
  };

  const removePending = (preview: string) => {
    URL.revokeObjectURL(preview);
    previews.current.delete(preview);
    setPendingImages((current) =>
      current.filter((image) => image.preview !== preview),
    );
    setSaved(false);
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setError(null);
    setSaved(false);
    if (!form.nombre.trim() || !form.precio.trim() || !form.discount.trim()) {
      setError("Completá nombre, precio y descuento.");
      return;
    }
    if (form.etiquetas.includes("oferta") && Number(form.discount) === 0) {
      setError("La etiqueta Oferta requiere un descuento mayor a cero.");
      return;
    }
    if (
      isCreating &&
      (!form.stock.trim() ||
        !Number.isInteger(Number(form.stock)) ||
        Number(form.stock) < 0 ||
        Number(form.stock) > 2_147_483_647)
    ) {
      setError("El stock inicial debe ser un entero entre 0 y 2147483647.");
      return;
    }
    if (!/^\d+$/.test(form.stockMinimo.trim()) || Number(form.stockMinimo) > 2_147_483_647) {
      setError("El aviso de stock bajo debe ser un número entero de 0 en adelante.");
      return;
    }
    const { stock, ...productData } = form;
    const body = new FormData();
    body.append(
      "datos",
      JSON.stringify({
        ...productData,
        ...(isCreating ? { stock: Number(stock) } : {}),
        precio: Number(form.precio),
        discount: Number(form.discount),
        stockMinimo: Number(form.stockMinimo),
        petFriendly: form.petFriendly === "" ? null : form.petFriendly === "Sí",
        imagenesEliminadas: removedIds,
      }),
    );
    setSaving(true);
    try {
      const files = await Promise.all(pendingImages.map(({ file }) => compressImage(file)));
      files.forEach((file) => body.append("imagenes", file));
      if (pendingThumbnail) body.append("miniatura", await compressImage(pendingThumbnail.file));
      const { data } = isCreating
        ? await axios.post<Plant>(`${API_BASE_URL}/api/productos`, body, {
            withCredentials: true,
          })
        : await axios.patch<Plant>(
            `${API_BASE_URL}/api/productos/${plant.id}/edicion`,
            body,
            { withCredentials: true },
          );
      if (isCreating) {
        navigate("/admin/productos");
        return;
      }
      setPlant(data);
      setForm(formValues(data));
      setRemovedIds([]);
      previews.current.forEach((url) => URL.revokeObjectURL(url));
      previews.current.clear();
      setPendingImages([]);
      setPendingThumbnail(null);
      setSaved(true);
    } catch (saveError) {
      setError(
        axios.isAxiosError<{ error: string }>(saveError) &&
          saveError.response?.data.error
          ? saveError.response.data.error
          : isCreating
            ? "No se pudo crear el producto. Intentá nuevamente."
            : "No se pudieron guardar los cambios. Intentá nuevamente.",
      );
    } finally {
      setSaving(false);
    }
  };

  const descriptionField = (
    <label className="flex flex-col gap-2">
      <span className="sr-only">Descripción</span>
      <textarea
        name="descripcion"
        value={form.descripcion}
        onChange={change}
        rows={6}
        maxLength={20000}
        className={`${inputClass} resize-y`}
      />
    </label>
  );
  const availabilitySwitch = (
    <button
      type="button"
      role="switch"
      aria-checked={form.habilitado}
      aria-labelledby="availability-label"
      aria-describedby="availability-help"
      onClick={() => {
        setForm((current) => ({ ...current, habilitado: !current.habilitado }));
        setSaved(false);
      }}
      className={`flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors lg:h-7 lg:w-12 ${form.habilitado ? "bg-primary-dark" : "bg-plum"}`}>
      <span className={`h-6 w-6 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none lg:h-5 lg:w-5 ${form.habilitado ? "translate-x-6 lg:translate-x-5" : "translate-x-0"}`} />
    </button>
  );
  const availabilityHelp = (
    <p id="availability-help" className="text-xs text-black/70">
      Al deshabilitarlo, seguirá visible con la cinta Sin stock, pero no se podrá abrir ni comprar. Las unidades se conservan. El cambio se aplica al guardar.
    </p>
  );
  const visibilitySetting = (
    <div className="rounded-sm bg-bg-light p-3">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p id="visibility-label" className="text-sm font-medium">Visible en la tienda</p>
          <p className={`mt-1 text-xs ${form.visible ? "text-primary-dark" : "text-cancel"}`} aria-live="polite">
            {form.visible ? "Visible" : "Oculto · No aparece en la tienda"}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={form.visible}
          aria-labelledby="visibility-label"
          aria-describedby="visibility-help"
          onClick={() => {
            setForm((current) => ({ ...current, visible: !current.visible }));
            setSaved(false);
          }}
          className={`flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors lg:h-7 lg:w-12 ${form.visible ? "bg-primary-dark" : "bg-plum"}`}>
          <span className={`h-6 w-6 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none lg:h-5 lg:w-5 ${form.visible ? "translate-x-6 lg:translate-x-5" : "translate-x-0"}`} />
        </button>
      </div>
      <p id="visibility-help" className="mt-3 text-xs text-black/70">
        Oculto no sale en categorías, búsqueda ni ficha, y no se puede comprar. Sirve para plantas que todavía no querés mostrar. El cambio se aplica al guardar.
      </p>
    </div>
  );
  const showTopCard = !isDesktop && plant !== null;

  return (
    <form className="product-form @container" onSubmit={(event) => void save(event)}>
      <header className="mb-6 flex items-start gap-4">
        {!isDesktop && (
          <button
            type="button"
            aria-label="Volver a productos"
            onClick={() => navigate("/admin/productos")}
            className="-ml-2 flex h-12 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-mauve/40">
            <Arrow2 aria-hidden="true" className="h-5 w-5 rotate-180" />
          </button>
        )}
        <div>
          <h1 className="font-Outfit text-3xl font-medium">
            {isCreating ? "Agregar producto" : "Editar producto"}
          </h1>
          <p className="mt-1 text-sm text-black/60">
            {plant
              ? `ID ${plant.id} · ${plant.nombre}`
              : "Completá los datos de la nueva planta."}
          </p>
        </div>
      </header>

      {showTopCard && (
        <div className="mb-4 flex items-center gap-3 rounded-2xl bg-bg-light p-4 shadow-sm min-[400px]:gap-4">
          <div className="flex size-[min(4rem,18vw)] shrink-0 min-[400px]:size-20 items-center justify-center overflow-hidden rounded-2xl bg-bg-order">
            {thumbnailPreview ? (
              <img src={thumbnailPreview} alt="" className="h-full w-full object-contain" />
            ) : (
              <span className="text-xs text-black/50">Sin foto</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 break-words font-Outfit text-base max-[399px]:leading-tight min-[400px]:text-xl">
              {[form.familia, form.nombre].filter(Boolean).join(" ")}
            </p>
            <p className="text-sm text-black/70">
              ${Number(form.precio || 0).toLocaleString("es-AR")} · {plant.stock} en stock
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-center gap-1">
            <span id="availability-label" className="sr-only">Producto habilitado</span>
            {availabilitySwitch}
            <span aria-live="polite" className={`text-xs ${form.habilitado ? "text-primary-dark" : "text-cancel"}`}>
              {form.habilitado ? "Habilitado" : "Deshabilitado"}
            </span>
          </div>
        </div>
      )}

      <fieldset
        disabled={saving}
        className="grid min-w-0 gap-4 disabled:opacity-70 lg:gap-8 @3xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4 lg:gap-8">
          <FormSection title="Datos de la planta" collapsible={collapsible} defaultOpen>
            <label className="flex flex-col gap-1 text-sm">
              Nombre
              <input
                name="nombre"
                value={form.nombre}
                onChange={change}
                required
                maxLength={100}
                className={inputClass}
              />
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label className="flex flex-col gap-1 text-sm">
                Precio ($)
                <input
                  name="precio"
                  type="number"
                  min="0"
                  max="99999999.99"
                  step="0.01"
                  required
                  value={form.precio}
                  onChange={change}
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Descuento (%)
                <input
                  name="discount"
                  type="number"
                  min={form.etiquetas.includes("oferta") ? 1 : 0}
                  max="100"
                  step="1"
                  required
                  value={form.discount}
                  onChange={change}
                  className={inputClass}
                />
              </label>
            </div>
          </FormSection>

          <FormSection
            title="Etiquetas"
            summary={plural(form.etiquetas.length, "elegida", "elegidas")}
            collapsible={collapsible}>
            <fieldset>
              <legend className="sr-only">Etiquetas</legend>
              <p className="mb-2 text-xs text-black/70">
                Podés marcar varias y elegir cuál mostrar en la tarjeta.
              </p>
              <div className="grid grid-cols-1 gap-2 @md:grid-cols-2">
                {productLabels.map((option) => (
                  <label
                    key={option.value}
                    title={option.help}
                    className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-sm border px-2 py-2 text-sm ${form.etiquetas.includes(option.value) ? "border-alt-dark bg-bg-light text-alt-dark" : "border-black/15"}`}>
                    <input
                      type="checkbox"
                      checked={form.etiquetas.includes(option.value)}
                      onChange={() => toggleLabel(option.value)}
                      className="h-4 w-4 shrink-0 accent-alt-dark"
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="flex flex-col gap-1 text-sm">
              Etiqueta visible en la tienda
              <select
                name="etiqueta"
                value={form.etiqueta}
                onChange={change}
                disabled={form.etiquetas.length === 0}
                className={`${inputClass} cursor-pointer disabled:opacity-60`}
                aria-describedby="label-help">
                {form.etiquetas.length === 0 && (
                  <option value="">Sin etiquetas</option>
                )}
                {productLabels
                  .filter((option) => form.etiquetas.includes(option.value))
                  .map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
              </select>
            </label>
            <p id="label-help" className="text-xs text-black/70">
              {selectedLabel?.help ??
                "Marcá las etiquetas que correspondan al producto."}
            </p>
            <LabelBadge label={form.etiqueta} />
          </FormSection>

          <FormSection
            title="Stock y estado"
            summary={`${isCreating ? form.stock : plant.stock} · ${plant?.ventas ?? 0} vendidas`}
            collapsible={collapsible}>
            <dl className="grid grid-cols-2 gap-4 rounded-sm bg-bg-light p-3 text-sm">
              <div>
                <dt className="text-black/60">
                  {isCreating ? "Stock inicial" : "Stock disponible"}
                </dt>
                <dd className="mt-1">
                  {isCreating ? (
                    <input
                      aria-label="Stock inicial"
                      name="stock"
                      type="number"
                      min="0"
                      max="2147483647"
                      step="1"
                      required
                      value={form.stock}
                      onChange={change}
                      className={inputClass}
                    />
                  ) : (
                    plant.stock
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-black/60">Cantidad vendida</dt>
                <dd className="mt-1">{plant?.ventas ?? 0}</dd>
              </div>
            </dl>
            <div className="rounded-sm bg-bg-light p-3">
              <label htmlFor="stock-minimo" className="text-sm font-medium">
                Avisar con stock bajo
              </label>
              <div className="mt-2 flex items-center gap-3 text-sm">
                <span className="text-black/60">Con</span>
                <div className="w-20 shrink-0 lg:w-16">
                <input
                  id="stock-minimo"
                  name="stockMinimo"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max="2147483647"
                  step="1"
                  required
                  value={form.stockMinimo}
                  onChange={change}
                  aria-describedby="stock-minimo-help"
                  className={`${inputClass} text-center`}
                />
                </div>
                <span className="text-black/60">unidades o menos</span>
              </div>
              <p id="stock-minimo-help" className="mt-2 text-xs text-black/60">
                {Number(form.stockMinimo) === 0
                  ? "Sin aviso para este producto."
                  : "Se marca en Productos y, si activaste las notificaciones, te llega un aviso al celular cuando una venta lo deja así. Poné 0 para no avisar."}
              </p>
              {!isCreating &&
                Number(form.stockMinimo) > 0 &&
                plant.stock <= Number(form.stockMinimo) && (
                  <p className="mt-2 text-xs text-cancel">Ahora tiene stock bajo.</p>
                )}
            </div>
            {showTopCard ? (
              availabilityHelp
            ) : (
              <div className="rounded-sm bg-bg-light p-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p id="availability-label" className="text-sm font-medium">Producto habilitado</p>
                    <p className={`mt-1 text-xs ${form.habilitado ? "text-primary-dark" : "text-cancel"}`} aria-live="polite">
                      {form.habilitado ? "Habilitado" : "Deshabilitado · Se mostrará sin stock"}
                    </p>
                  </div>
                  {availabilitySwitch}
                </div>
                <div className="mt-3">{availabilityHelp}</div>
              </div>
            )}
            {visibilitySetting}
            {form.habilitado && Number(isCreating ? form.stock : plant.stock) === 0 && (
              <p className="text-xs text-cancel">Sin unidades disponibles: se mostrará sin stock aunque esté habilitado.</p>
            )}
          </FormSection>

          <FormSection
            title="Clasificación"
            summary={[form.familia, form.tipo].filter(Boolean).join(" · ") || undefined}
            collapsible={collapsible}>
            <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
              {textFields.map((field) => (
                <label
                  key={field.name}
                  className="flex min-w-0 flex-col gap-1 text-sm">
                  {field.label}
                  <input
                    name={field.name}
                    value={form[field.name]}
                    onChange={change}
                    maxLength={field.maxLength}
                    className={inputClass}
                  />
                </label>
              ))}
              {selectFields.map((field) => (
                <label
                  key={field.name}
                  className="flex min-w-0 flex-col gap-1 text-sm">
                  {field.label}
                  <select
                    name={field.name}
                    value={form[field.name]}
                    onChange={change}
                    className={`${inputClass} cursor-pointer`}>
                    <option value="">Sin especificar</option>
                    {form[field.name] &&
                      !field.options.some(
                        (option) => option === form[field.name],
                      ) && (
                        <option value={form[field.name]} disabled>
                          Actual: {form[field.name]} (elegí una opción)
                        </option>
                      )}
                    {field.options.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </FormSection>

          {plant && (
            <FormSection
              title="Oferta por cantidad"
              summary={plant.ofertaConfig ? offerTitle(plant.ofertaConfig) : "Sin oferta"}
              collapsible={collapsible}>
              <OfferEditor
                plantId={plant.id}
                precio={plant.precio}
                discount={plant.discount}
                initialOffer={plant.ofertaConfig ?? null}
              />
            </FormSection>
          )}

          {!isDesktop && (
            <FormSection title="Descripción" collapsible={collapsible}>
              {descriptionField}
            </FormSection>
          )}
        </div>

        <FormSection
          title="Imágenes"
          summary={plural(imageCount, "foto", "fotos")}
          collapsible={collapsible}>
          <p className="text-xs text-black/70">
            JPG, PNG o WebP, hasta 5 MB por imagen. Los cambios se aplican al
            guardar.
          </p>
          <div className="flex items-center gap-4 rounded-sm bg-bg-light p-4 shadow-sm">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-bg-order">
              {pendingThumbnail || currentThumbnail ? (
                <img
                  src={pendingThumbnail?.preview ?? productImageUrl(currentThumbnail?.url)}
                  alt={`Miniatura de ${plant?.nombre ?? form.nombre}`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="px-2 text-center text-xs text-black/50">Sin miniatura</span>
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <p className="font-Outfit text-lg">Miniatura</p>
              <p className="text-xs text-black/70">
                {pendingThumbnail
                  ? "Nueva miniatura: se aplica al guardar."
                  : currentThumbnail
                    ? "Es la imagen de la tarjeta en la tienda. No aparece en la galería de la ficha."
                    : "Sin miniatura, la tarjeta usa la primera foto de la galería."}
              </p>
              <div className="flex flex-wrap gap-4 text-sm">
                <label className="cursor-pointer text-alt-dark underline">
                  {pendingThumbnail || currentThumbnail ? "Cambiar" : "Subir miniatura"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={chooseThumbnail}
                    aria-label="Elegir miniatura"
                    className="sr-only"
                  />
                </label>
                {pendingThumbnail ? (
                  <button type="button" onClick={discardPendingThumbnail} className="cursor-pointer text-cancel underline">
                    Descartar
                  </button>
                ) : (
                  currentThumbnail && (
                    <button
                      type="button"
                      onClick={() => {
                        setRemovedIds((current) => [...current, currentThumbnail.id]);
                        setSaved(false);
                      }}
                      className="cursor-pointer text-cancel underline">
                      Quitar
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
          <p className="font-Outfit text-lg">Galería de la ficha</p>
          <div className="grid grid-cols-2 gap-4">
            {galleryImages.map((image) => (
              <figure
                key={image.id}
                className="relative min-w-0 rounded-sm bg-bg-light shadow-sm">
                <img
                  src={productImageUrl(image.url)}
                  alt={`${plant?.nombre ?? form.nombre} — imagen ${image.id}`}
                  className="aspect-square w-full rounded-t-sm object-contain"
                />
                <button
                  type="button"
                  aria-label={`Quitar imagen ${image.id}`}
                  onClick={() => {
                    setRemovedIds((current) => [...current, image.id]);
                    setSaved(false);
                  }}
                  className="absolute right-2 top-2 cursor-pointer rounded-sm bg-bg-light p-2 text-cancel shadow-sm">
                  <Trash className="h-4 w-4" />
                </button>
              </figure>
            ))}
            {pendingImages.map(({ preview, file }) => (
              <figure
                key={preview}
                className="relative min-w-0 rounded-sm bg-bg-light shadow-sm">
                <img
                  src={preview}
                  alt={`Vista previa de ${file.name}`}
                  className="aspect-square w-full rounded-t-sm object-contain"
                />
                <figcaption className="px-2 py-1 text-xs text-primary-dark">
                  Nueva imagen
                </figcaption>
                <button
                  type="button"
                  aria-label={`Quitar ${file.name}`}
                  onClick={() => removePending(preview)}
                  className="absolute right-2 top-2 cursor-pointer rounded-sm bg-bg-light p-2 text-cancel shadow-sm">
                  <Trash className="h-4 w-4" />
                </button>
              </figure>
            ))}
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-sm border border-dashed border-alt-dark/50 bg-bg-light text-alt-dark">
              <Add className="h-8 w-8" />
              <span className="text-sm">Agregar imágenes</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={addImages}
                aria-label="Agregar imágenes"
                className="sr-only"
              />
            </label>
          </div>
          {removedIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setRemovedIds([]);
                setSaved(false);
              }}
              className="cursor-pointer self-start text-sm text-alt-dark underline">
              Deshacer imágenes quitadas ({removedIds.length})
            </button>
          )}
        </FormSection>

        {isDesktop && (
          <FormSection title="Descripción" collapsible={false} className="@3xl:col-span-2">
            {descriptionField}
          </FormSection>
        )}
      </fieldset>

      <div className="mt-5 min-h-5 text-sm" aria-live="polite">
        {error && (
          <p role="alert" className="text-cancel">
            {error}
          </p>
        )}
        {saved && (
          <p role="status" className="text-primary-dark">
            Cambios guardados.
          </p>
        )}
      </div>

      {isDesktop ? (
        <div className="mb-5 mt-3 flex items-center gap-4 font-Outfit">
          <button
            type="submit"
            disabled={saving}
            className="cursor-pointer rounded-sm bg-alt-dark px-5 py-2 font-Outfit text-lg font-light text-white shadow-sm disabled:opacity-50">
            {saving ? "Guardando..." : isCreating ? "Crear producto" : "Guardar cambios"}
          </button>
          {saving ? (
            <span className="text-sm text-black/50">Cancelar</span>
          ) : (
            <button
              type="button"
              onClick={() => navigate("/admin/productos")}
              className="cursor-pointer text-sm text-alt-dark">
              Cancelar
            </button>
          )}
        </div>
      ) : (
        <div className="fixed inset-x-0 bottom-0 z-40 px-2 pb-4 min-[360px]:px-4">
          <div className="mx-auto flex max-w-2xl gap-2 rounded-full bg-nav p-2 shadow-md min-[400px]:gap-4">
            <button
              type="button"
              disabled={saving}
              onClick={() => navigate("/admin/productos")}
              className="h-12 min-w-0 flex-[1_1_auto] min-[400px]:flex-1 cursor-pointer truncate whitespace-nowrap rounded-full border border-plum max-[399px]:px-2 font-Outfit text-sm text-plum disabled:opacity-50 min-[400px]:text-lg">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-12 min-w-0 flex-[2_1_auto] min-[400px]:flex-2 cursor-pointer truncate whitespace-nowrap rounded-full bg-plum max-[399px]:px-2 font-Outfit text-sm text-bg-light shadow-sm disabled:opacity-60 min-[400px]:text-lg">
              {saving ? "Guardando..." : isCreating ? "Crear producto" : "Guardar cambios"}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
