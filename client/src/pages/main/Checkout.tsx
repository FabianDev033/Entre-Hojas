import { useEffect, useState, type FormEvent } from "react";
import axios from "axios";
import { User, Phone } from "../../assets/icons";
import { Bank, Wallet, CardCheckout, BgLocation } from "../../assets/icons";
import FieldError from "../../Components/checkout/FieldError";
import BulkOrderNotice from "../../Components/checkout/BulkOrderNotice";
import LocationModal from "../../Components/checkout/LocationModal";
import { Notice } from "../../Components/common";
import { Logo } from "../../assets/images";
import { useNavigate, useLocation } from "react-router-dom";
import { useCart } from "../../contexts/CartContext";
import { isProductAvailable } from "../../utils/productAvailability";
import {
  readSavedLocation,
  saveLocation,
  shortAddress,
  type SavedLocation,
} from "../../utils/location";
import { priceWithOffer, type StoreOffer } from "../../utils/quantityOffer";
import { isValidPhone } from "../../utils/phone";
import { API_BASE_URL } from "../../utils/apiBaseUrl";
import { exceedsOrderLimits } from "../../utils/orderLimits";
import { comboContents, plantName, type ComboDetail } from "../../utils/combos";

type PaymentMethod = "transferencia" | "mercado_pago" | "efectivo";

/** Datos obligatorios, en el orden en que aparecen en la pantalla. */
const requiredFields = ["direccion", "nombre", "telefono", "pago"] as const;
type RequiredField = (typeof requiredFields)[number];

const NORMAL_FIELD =
  "border-alt/30 bg-bg-dark focus-visible:border-primary-dark focus-visible:ring-2 focus-visible:ring-primary-dark/25";
const ERROR_FIELD = "border-cancel bg-cancel/10 ring-1 ring-cancel focus-visible:ring-2";

/** Lleva la pantalla al dato que falta y deja el foco ahí. */
function goToField(field: RequiredField) {
  const element = document.getElementById(field);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
}

function formatMoney(value: number) {
  return `$ ${Math.round(value).toLocaleString("es-AR")}`;
}

function discountedPrice(price: number, discount: number) {
  return price * (1 - Math.max(0, discount) / 100);
}

/** Total de la línea con el % y la oferta por cantidad. El servidor cobra lo mismo. */
function lineTotal(plant: { precio: number; discount: number; oferta?: StoreOffer | null }, quantity: number) {
  return priceWithOffer(discountedPrice(plant.precio, plant.discount), quantity, plant.oferta).total;
}

export default function Checkout() {
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [savedLocation, setSavedLocation] = useState<SavedLocation | null>(() =>
    readSavedLocation(),
  );
  const [errors, setErrors] = useState<Partial<Record<RequiredField, string>>>({});
  const clearError = (field: RequiredField) =>
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  const displayAddress = savedLocation
    ? shortAddress(`${savedLocation.address}, ${savedLocation.city}`)
    : "";
  const handleLocationSave = (location: SavedLocation) => {
    saveLocation(location);
    setSavedLocation(location);
    clearError("direccion");
    setShowLocationModal(false);
  };

  interface CheckoutItem {
    plantId: number;
    quantity: number;
  }

  interface CheckoutPlant {
    id: number;
    stock: number;
    habilitado: boolean;
    nombre: string;
    familia: string;
    precio: number;
    discount: number;
    oferta?: StoreOffer | null;
  }

  interface CheckoutCombo {
    comboId: number;
    quantity: number;
  }

  const location = useLocation();
  // Se lee una sola vez: volver atrás desde el mapa renueva `location` y recargaría el resumen.
  const [checkoutState] = useState(
    () => location.state as { items?: CheckoutItem[]; combos?: CheckoutCombo[] } | null,
  );
  const items = checkoutState?.items;
  const comboItems = checkoutState?.combos;
  const [combos, setCombos] = useState<ComboDetail[]>([]);
  const [plants, setPlants] = useState<CheckoutPlant[]>([]);
  const [isLoadingPlants, setIsLoadingPlants] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Uno por compra: si se corta la conexión y se reintenta, la API devuelve la misma orden en vez de crear otra.
  // Sin https (red local en desarrollo) randomUUID no existe y el código lo genera la API.
  const [trackingCode] = useState(() => crypto.randomUUID?.());
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | "">("");
  const navigate = useNavigate();
  const { removeItem, removeCombo } = useCart();

  useEffect(() => {
    if ((items?.length ?? 0) + (comboItems?.length ?? 0) === 0) {
      navigate("/", { replace: true });
      return;
    }

    const controller = new AbortController();

    const fetchPlants = async () => {
      setIsLoadingPlants(true);
      setLoadError(null);
      try {
        const [responses, comboResponses] = await Promise.all([
          Promise.all(
            (items ?? []).map((item) =>
              axios.get<CheckoutPlant>(
                `${API_BASE_URL}/api/plantas/${item.plantId}`,
                { signal: controller.signal },
              ),
            ),
          ),
          Promise.all(
            (comboItems ?? []).map((item) =>
              axios.get<ComboDetail>(`${API_BASE_URL}/api/combos/${item.comboId}`, { signal: controller.signal }),
            ),
          ),
        ]);
        if (!controller.signal.aborted) {
          const loadedPlants = responses.map((response) => response.data);
          const loadedCombos = comboResponses.map((response) => response.data);
          setPlants(loadedPlants);
          setCombos(loadedCombos);
          const comboShort = loadedCombos.some(
            (combo) => combo.disponibles < (comboItems?.find(({ comboId }) => comboId === combo.id)?.quantity ?? 1),
          );
          const plantShort = loadedPlants.some(
            (plant) =>
              !isProductAvailable(plant) ||
              plant.stock < (items?.find(({ plantId }) => plantId === plant.id)?.quantity ?? 1),
          );
          if (plantShort || comboShort) {
            setLoadError(
              "No queda stock para uno de los productos. Volvé al carrito para revisar tu compra.",
            );
          }
        }
      } catch (error) {
        if (!axios.isCancel(error) && !controller.signal.aborted) {
          setLoadError("No pudimos cargar el resumen de tu compra.");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingPlants(false);
      }
    };

    void fetchPlants();
    return () => controller.abort();
  }, [items, comboItems, navigate]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (
      isSubmitting ||
      isLoadingPlants ||
      loadError ||
      plants.some((plant) => !isProductAvailable(plant))
    )
      return;
    const formData = new FormData(event.currentTarget);
    const nombre = String(formData.get("nombre") ?? "").trim();
    const telefono = String(formData.get("telefono") ?? "").trim();
    const missing: typeof errors = {
      direccion: savedLocation ? undefined : "Falta la dirección.",
      nombre: nombre ? undefined : "Ingresá tu nombre completo.",
      telefono: isValidPhone(telefono)
        ? undefined
        : telefono
          ? "Revisá el número: va con código de área."
          : "Ingresá tu WhatsApp con código de área.",
      pago: paymentMethod ? undefined : "Elegí un medio de pago.",
    };
    setErrors(missing);
    setSubmitError(null);
    const firstMissing = requiredFields.find((field) => missing[field]);
    if (firstMissing) goToField(firstMissing);
    if (firstMissing || !savedLocation || !paymentMethod) return;

    setIsSubmitting(true);
    try {
      const response = await axios.post<{ orderId: number; trackingCode: string }>(
        `${API_BASE_URL}/api/ordenes/checkout`,
        {
          items: items ?? [],
          combos: comboItems ?? [],
          customer: {
            nombre,
            telefono,
            direccion: [savedLocation.address, savedLocation.city]
              .filter(Boolean)
              .join(", "),
            detalleUbicacion: savedLocation.details,
            latitude: savedLocation.latitude,
            longitude: savedLocation.longitude,
          },
          paymentMethod,
          trackingCode,
        },
      );
      items?.forEach(({ plantId }) => removeItem(plantId));
      comboItems?.forEach(({ comboId }) => removeCombo(comboId));
      navigate(`/orden/${response.data.trackingCode}`, { replace: true });
    } catch (error) {
      if (axios.isAxiosError(error)) {
        setSubmitError(
          error.response?.data?.error ??
            "No pudimos crear la orden. Intentá nuevamente.",
        );
      } else {
        setSubmitError("No pudimos crear la orden. Intentá nuevamente.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const originalTotal = plants.reduce((total, plant) => {
    const item = items?.find(({ plantId }) => plantId === plant.id);
    return item ? total + plant.precio * item.quantity : total;
  }, 0);
  const comboQuantity = (comboId: number) => comboItems?.find((item) => item.comboId === comboId)?.quantity ?? 0;
  // Los combos se cobran a precio fijo; su ahorro frente a las plantas sueltas entra en "Descuentos y ofertas".
  const comboOriginal = combos.reduce(
    (sum, combo) => sum + Math.max(combo.precio, combo.precioSuelto) * comboQuantity(combo.id),
    0,
  );
  const comboTotal = combos.reduce((sum, combo) => sum + combo.precio * comboQuantity(combo.id), 0);
  const total =
    plants.reduce((sum, plant) => {
      const item = items?.find(({ plantId }) => plantId === plant.id);
      return item ? sum + lineTotal(plant, item.quantity) : sum;
    }, 0) + comboTotal;
  const plantLines = plants.map((plant) => ({
    plantId: plant.id,
    name: plantName(plant),
    quantity: items?.find(({ plantId }) => plantId === plant.id)?.quantity ?? 0,
  }));
  const comboLines = combos.map((combo) => ({ name: combo.nombre, quantity: comboQuantity(combo.id), plants: combo.plantas }));
  // "Pedir ahora" llega acá sin pasar por el carrito.
  const isBulkOrder = exceedsOrderLimits(plantLines, comboLines);
  const totalDiscount = originalTotal + comboOriginal - total;

  const paymentOptions: Array<{
    value: PaymentMethod;
    label: string;
  }> = [
    { value: "transferencia", label: "Transferencia bancaria" },
    { value: "mercado_pago", label: "Mercado Pago" },
    { value: "efectivo", label: "Efectivo" },
  ];

  return (
    <main className="relative isolate min-h-dvh overflow-hidden bg-primary pb-0 font-Manrope lg:pb-12 text-primary-darkest">
      {/* Desktop: el mapa ocupa toda la página y las tarjetas flotan encima. */}
      <div className="absolute inset-0 -z-10 hidden lg:block" aria-hidden="true">
        <BgLocation className="h-full w-full opacity-80" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(42,66,38,0.16)_100%)]" />
      </div>

      <section className="relative h-64 overflow-hidden bg-primary sm:h-72 lg:h-80 lg:bg-transparent">
        <div className="absolute inset-0 bg-primary h-64 lg:hidden" aria-hidden="true">
          <BgLocation className="h-full w-full" />
        </div>
        {/* Desktop: recorrido punteado desde el vivero hasta la ubicación del cliente. */}
        <div
          className="absolute left-1/2 top-0 hidden h-80 w-[1440px] -translate-x-1/2 lg:block"
          aria-hidden="true">
          <svg viewBox="0 0 1440 320" className="absolute inset-0 h-full w-full" fill="none">
            <path
              d="M492 148 C 540 56, 620 40, 668 88"
              className="stroke-bg-light"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray="1 12"
            />
          </svg>
          <div className="absolute left-[464px] top-[120px] flex size-14 items-center justify-center rounded-full bg-bg-light shadow-md">
            <img src={Logo} alt="" className="size-10 object-contain" />
          </div>
        </div>
        <div
          className="absolute left-1/2 top-8 flex size-16 -translate-x-1/2 items-center justify-center rounded-full bg-primary-dark/20 lg:top-12 lg:size-24"
          aria-hidden="true">
          <span className="absolute inset-0 hidden animate-ping rounded-full bg-primary-dark/20 [animation-duration:2.4s] motion-reduce:animate-none lg:block" />
          <div className="relative flex size-12 items-center justify-center rounded-full bg-primary-dark text-bg-light shadow-md lg:size-16">
            <svg
              viewBox="0 0 24 24"
              className="size-6 fill-none stroke-current stroke-2 lg:size-8"
              aria-hidden="true">
              <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
          </div>
        </div>
        <div className={`absolute inset-x-4 bottom-6 z-10 mx-auto flex min-h-20 max-w-2xl items-center justify-between gap-3 rounded-[28px] lg:inset-x-8 lg:max-w-5xl lg:px-8 border bg-bg-light px-4 py-3 shadow-[0_8px_20px_rgba(42,66,38,0.18)] sm:px-6 ${
            errors.direccion ? "border-cancel ring-1 ring-cancel" : "border-white/70"
          }`}>
          <div className="min-w-0">
            <p className="text-sm text-primary-dark font-medium sm:text-sm">
              Entrega en
            </p>
            <p className="line-clamp-2 break-words font-Outfit text-base font-semibold text-primary-darkest sm:text-lg">
              {displayAddress || "Tu ubicación"}
            </p>
            {savedLocation?.details && (
              <p className="mt-1 truncate text-xs text-alt-faded">
                {savedLocation.details}
              </p>
            )}
            <button
              type="button"
              id="direccion"
              aria-describedby={errors.direccion ? "direccion-error" : undefined}
              onClick={() => setShowLocationModal(true)}
              className="mt-1 cursor-pointer text-left text-sm font-Outfit font-base text-alt-dark underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alt-dark">
              {savedLocation ? "Cambiar dirección" : "Agregar dirección"}
            </button>
            <div className={errors.direccion ? "mt-1" : undefined}>
              <FieldError id="direccion-error">{errors.direccion}</FieldError>
            </div>
          </div>
          <span className="shrink-0 rounded-xs bg-primary-dark px-2 py-1.5 text-sm font-Outfit font-base text-white sm:text-xs">
            Envío gratis!
          </span>
        </div>
      </section>

      <div className="relative -mt-1 rounded-t-4xl bg-bg-light px-4 pb-6 pt-4 sm:px-6 lg:mx-8 lg:mt-0 lg:max-w-5xl xl:mx-auto lg:rounded-4xl lg:px-8 lg:py-8 lg:shadow-[0_8px_20px_rgba(42,66,38,0.18)]">
        <form
          id="checkout-form"
          onSubmit={handleSubmit}
          className="mx-auto flex w-full max-w-2xl flex-col gap-6 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-12">
          <section
            aria-labelledby="contact-heading"
            className="flex flex-col gap-3">
            {isBulkOrder && <BulkOrderNotice lines={[...plantLines, ...comboLines]} />}
            <h1
              id="contact-heading"
              className="font-Outfit text-xl font-medium text-primary-darkest">
              Datos de contacto
            </h1>
            <label className="relative flex min-h-12 items-center">
              <User
                className="pointer-events-none absolute left-3 size-5 text-alt-dark"
                aria-hidden="true"
              />
              <input
                name="nombre"
                type="text"
                id="nombre"
                autoComplete="name"
                maxLength={100}
                placeholder="Nombre completo"
                aria-label="Nombre completo"
                aria-required="true"
                aria-invalid={!!errors.nombre}
                aria-describedby={errors.nombre ? "nombre-error" : undefined}
                onChange={() => clearError("nombre")}
                className={`h-12 w-full rounded-2xl border pl-10 pr-3 placeholder:font-medium placeholder:text-base placeholder:font-Outfit text-sm text-primary-darkest shadow-sm outline-none placeholder:text-alt-faded sm:text-base ${errors.nombre ? ERROR_FIELD : NORMAL_FIELD}`}
              />
            </label>
            <FieldError id="nombre-error">{errors.nombre}</FieldError>
            <label className="relative flex min-h-12 items-center">
              <Phone
                className="pointer-events-none absolute left-3 size-5 text-alt-dark"
                aria-hidden="true"
              />
              <input
                name="telefono"
                type="tel"
                id="telefono"
                autoComplete="tel"
                placeholder="WhatsApp"
                aria-label="WhatsApp con código de área"
                maxLength={50}
                aria-required="true"
                aria-invalid={!!errors.telefono}
                aria-describedby={errors.telefono ? "telefono-error" : undefined}
                onChange={() => clearError("telefono")}
                className={`h-12 w-full rounded-2xl border pl-10 pr-3 placeholder:font-medium placeholder:text-base placeholder:font-Outfit text-sm text-primary-darkest shadow-sm outline-none placeholder:text-alt-faded sm:text-base ${errors.telefono ? ERROR_FIELD : NORMAL_FIELD}`}
              />
            </label>
            <FieldError id="telefono-error">{errors.telefono}</FieldError>
          </section>

          <fieldset
            className="flex flex-col gap-3"
            aria-describedby={errors.pago ? "payment-hint pago-error" : "payment-hint"}>
            <legend className="mb-1 font-Outfit text-xl font-medium text-primary-darkest">
              Medios de pago
            </legend>
            <p id="payment-hint" className="sr-only">
              Seleccioná un medio de pago para continuar.
            </p>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {paymentOptions.map(({ value, label }) => {
                const isSelected = paymentMethod === value;
                return (
                  <label key={value} className="block cursor-pointer">
                    <input
                      className="peer sr-only"
                      id={value === paymentOptions[0].value ? "pago" : undefined}
                      name="pago"
                      type="radio"
                      value={value}
                      checked={isSelected}
                      onChange={() => {
                        setPaymentMethod(value);
                        clearError("pago");
                      }}
                    />
                    <span
                      className={`flex min-h-25 flex-col items-center justify-center gap-2 bg-bg-light rounded-2xl border px-2 py-3 text-center transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary-dark sm:min-h-32 sm:gap-3 ${
                        isSelected
                          ? "border-primary-dark/60 bg-bg-order"
                          : errors.pago
                            ? "border-cancel bg-cancel/5 hover:bg-cancel/10"
                            : "border-bg-darker bg-bg-light hover:bg-bg-dark/70"
                      }`}>
                      {value === "transferencia" ? (
                        <Bank className="w-7" />
                      ) : value === "efectivo" ? (
                        <Wallet className="w-7" />
                      ) : (
                        <CardCheckout className="w-7" />
                      )}
                      <span className="font-Outfit text-sm font-base leading-tight text-primary-darkest sm:text-sm">
                        {label}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
            <FieldError id="pago-error">{errors.pago}</FieldError>
          </fieldset>

          <section
            aria-labelledby="summary-heading"
            className="flex flex-col gap-2 pb-32 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:rounded-3xl lg:bg-bg-dark lg:p-6 lg:pb-6">
            <h2
              id="summary-heading"
              className="font-Outfit text-xl font-medium text-primary-darkest">
              Resumen de compra
            </h2>
            {isLoadingPlants && (
              <p className="text-sm text-primary-dark/75" role="status">
                Cargando productos...
              </p>
            )}
            {loadError && (
              <p className="text-sm text-cancel" role="alert">
                {loadError}
              </p>
            )}
            {plants.map((plant) => {
              const item = items?.find(({ plantId }) => plantId === plant.id);
              if (!item) return null;
              return (
                <div
                  key={plant.id}
                  className="flex items-start justify-between gap-4 text-base text-primary-darkest">
                  <span className="min-w-0">
                    {plant.familia} {plant.nombre} x{item.quantity}
                  </span>
                  <span className="shrink-0 font-Outfit text-lg">
                    {formatMoney(lineTotal(plant, item.quantity))}
                  </span>
                </div>
              );
            })}
            {combos.map((combo) => (
              <div key={`combo-${combo.id}`} className="flex items-start justify-between gap-4 text-base text-primary-darkest">
                <span className="min-w-0">
                  {combo.nombre} x{comboQuantity(combo.id)}
                  <span className="block text-xs text-primary-dark/75">
                    {comboContents(combo.plantas)}
                  </span>
                </span>
                <span className="shrink-0 font-Outfit text-lg">
                  {formatMoney(combo.precio * comboQuantity(combo.id))}
                </span>
              </div>
            ))}
            {totalDiscount > 0 && (
              <div className="flex justify-between gap-4 text-base text-primary-dark">
                <span>Descuentos y ofertas</span>
                <span className="shrink-0 font-Outfit text-lg">
                  − {formatMoney(totalDiscount)}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-4 text-base text-primary-dark">
              <span>Envío</span>
              <span className="text-primary-dark font-Outfit text-lg font-medium">
                Gratis
              </span>
            </div>
            <div className="mt-4 hidden flex-col gap-4 border-t border-primary-darkest/15 pt-4 lg:flex">
              <div className="flex items-end justify-between gap-4 font-Outfit">
                <span className="text-lg">Total</span>
                <span className="font-Manrope text-3xl font-bold">
                  {formatMoney(total)}
                </span>
              </div>
              {submitError && (
                <Notice>{submitError}</Notice>
              )}
              <button
                type="submit"
                disabled={isSubmitting || isLoadingPlants || isBulkOrder || !!loadError}
                className="h-12 w-full cursor-pointer rounded-full bg-primary-dark font-Outfit text-lg font-medium text-bg-light shadow-sm transition-colors hover:bg-primary-darkest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest disabled:cursor-not-allowed disabled:opacity-50">
                {isSubmitting ? "Creando orden..." : "Ordenar y finalizar"}
              </button>
            </div>
          </section>
        </form>
      </div>

      <section className="fixed bottom-5 left-1/2 z-20 flex w-11/12 max-w-2xl lg:hidden -translate-x-1/2 rounded-full border bg-primary-dark py-3 pl-6 pr-3 text-white max-[359px]:pl-4 max-[359px]:pr-2">
        {/* En celus angostos (o con la letra agrandada) el total y el botón no entraban
            en dos columnas iguales: el total ocupa lo que necesita y el botón el resto. */}
        <div className="flex w-full items-center gap-3 max-[359px]:gap-2 sm:grid sm:grid-cols-2 sm:gap-0">
          <div className="flex shrink-0 flex-col font-Outfit text-lg font-base max-sm:leading-tight max-[359px]:text-base">
            <span>Total</span>
            <span className="whitespace-nowrap font-Manrope font-bold text-3xl max-[399px]:text-2xl">
              {formatMoney(total)}
            </span>
          </div>
          {submitError && (
            <div className="absolute inset-x-0 bottom-full mb-2 rounded-xl bg-bg-light shadow-md">
              <Notice>{submitError}</Notice>
            </div>
          )}
          <div className="flex h-full min-w-0 flex-1 items-center justify-center sm:w-full">
            <button
              form="checkout-form"
              type="submit"
              disabled={isSubmitting || isLoadingPlants || isBulkOrder || !!loadError}
              className="min-h-11/12 w-full rounded-full bg-bg-light px-2 font-Outfit max-sm:min-h-12 max-sm:px-3 max-sm:py-2 max-sm:leading-tight text-base font-medium sm:text-lg text-primary-darkest shadow-sm transition-colors hover:bg-bg-light/60 hover:cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest disabled:cursor-not-allowed disabled:opacity-50">
              {isSubmitting ? "Creando orden..." : "Ordenar y finalizar"}
            </button>
          </div>
        </div>
      </section>

      {showLocationModal && (
        <LocationModal
          initialLocation={savedLocation}
          onClose={() => setShowLocationModal(false)}
          onSave={handleLocationSave}
        />
      )}
    </main>
  );
}
