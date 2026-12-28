import axios from "axios";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Share } from "../../assets/icons";
import { AddToCartButton, ComboCollage, DetailError, DetailGone, DetailHeader, FadeInImage, GalleryPhoto, InCartStatus, PhotoGallery, PlantDetailSkeleton, primaryPurchaseButton, QuantityStepper } from "../../Components/common";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useCart } from "../../contexts/CartContext";
import { API_BASE_URL } from "../../utils/apiBaseUrl";
import { comboSavings, plantName, type ComboDetail as Combo } from "../../utils/combos";
import { maxCombosPerOrder } from "../../utils/orderLimits";
import { photoLabel } from "../../utils/photoLabel";
import { productImageUrl } from "../../utils/productImage";
import { storeMoney } from "../../utils/quantityOffer";
import { sharePage } from "../../utils/sharePage";

const shareCombo = (name: string) =>
  sharePage({ title: `${name} · Entre Hojas`, text: `Mirá el ${name} en Entre Hojas` });

/** "15 de diciembre" a partir de "2026-12-15". */
const formatDay = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString("es-AR", { day: "numeric", month: "long" });

/**
 * Ficha de un combo: portada o collage (más las fotos extra que haya subido
 * Pedro), precio contra lo que salen las plantas sueltas y qué incluye. El
 * combo no tiene stock propio: `disponibles` sale del stock de sus plantas.
 */
export default function ComboDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { combos, addCombo } = useCart();
  const [combo, setCombo] = useState<Combo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [photo, setPhoto] = useState<HTMLElement | null>(null);
  const [heading, setHeading] = useState<HTMLElement | null>(null);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    const controller = new AbortController();
    const loadCombo = async () => {
      setIsLoading(true);
      setError(null);
      setNotFound(false);
      try {
        const { data } = await axios.get<Combo>(`${API_BASE_URL}/api/combos/${encodeURIComponent(id ?? "")}`, {
          signal: controller.signal,
        });
        setCombo(data);
      } catch (requestError) {
        if (axios.isCancel(requestError)) return;
        setCombo(null);
        if (axios.isAxiosError(requestError) && requestError.response?.status === 404) setNotFound(true);
        else setError("No pudimos cargar el combo. Revisá tu conexión y probá de nuevo.");
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };
    void loadCombo();
    return () => controller.abort();
  }, [id, attempt]);

  // Al pasar a otro combo, la cantidad arranca de cero.
  const [previousId, setPreviousId] = useState(id);
  if (previousId !== id) {
    setPreviousId(id);
    setQuantity(1);
  }

  usePageTitle(combo?.nombre);

  const available = combo?.disponibles ?? 0;
  const maxQuantity = combo ? maxCombosPerOrder(combo) : 0;
  const inCart = combos.find(({ comboId }) => comboId === combo?.id)?.quantity ?? 0;
  const isCartFull = inCart >= maxQuantity;
  const savings = combo ? comboSavings(combo) : 0;

  const handleAdd = () => {
    if (!combo || available === 0) return;
    addCombo(combo.id, quantity, maxQuantity);
  };

  const handleOrderNow = () => {
    if (!combo || available === 0) return;
    navigate("/checkout", { state: { items: [], combos: [{ comboId: combo.id, quantity }] } });
  };

  return (
    <div className="bg-bg-light pb-24 md:max-lg:pt-20 lg:bg-transparent lg:pb-16 lg:pt-8">
      <DetailHeader
        title={combo?.nombre}
        shareLabel="Compartir combo"
        onShare={() => combo && void shareCombo(combo.nombre)}
        photo={photo}
        heading={heading}
      />

      {isLoading && <PlantDetailSkeleton />}
      {!isLoading && error && <DetailError message={error} onRetry={() => setAttempt((current) => current + 1)} />}
      {!isLoading && notFound && <DetailGone title="Este combo ya no está disponible" />}

      {!isLoading && combo && (
        <div className="mx-auto flex max-w-6xl animate-fade-in flex-col gap-6 px-4 sm:px-6 md:grid md:grid-cols-2 md:items-start lg:gap-12 lg:px-8">
          <section className="relative md:sticky md:top-20 lg:top-16">
            {/* En tablet no hay foto detrás del header: al estar oculta, el header es siempre una barra. */}
            <div ref={setPhoto} aria-hidden="true" className="pointer-events-none absolute inset-0 md:hidden" />
            <PhotoGallery
              frameClassName="h-72 bg-bg-order sm:h-96"
              // La primera "foto" es siempre la portada o el collage; después, la galería.
              slides={[
                {
                  key: "portada",
                  content: (
                    <div className={`h-full w-full ${available === 0 ? "opacity-60 grayscale-50" : ""}`}>
                      <ComboCollage name={combo.nombre} cover={combo.portada} plants={combo.plantas} />
                    </div>
                  ),
                  thumb: <ComboCollage name={combo.nombre} cover={combo.portada} plants={combo.plantas.slice(0, 4)} />,
                },
                ...combo.imagenes.map((image, index) => ({
                  key: image.id,
                  content: <GalleryPhoto src={productImageUrl(image.url)} alt={photoLabel(combo.nombre, index + 1, combo.imagenes.length + 1)} />,
                  thumb: <FadeInImage src={productImageUrl(image.url)} alt="" loading="lazy" fetchPriority="low" className="h-full w-full object-cover" />,
                })),
              ]}>
              <span className="absolute bottom-3 left-3 rounded-full bg-alt-dark px-3 py-1 font-Outfit text-sm text-white shadow-md lg:bottom-auto lg:left-4 lg:top-4">
                Combo
              </span>
            </PhotoGallery>
          </section>

          <div className="flex flex-col gap-5">
            <section className="flex w-full flex-col gap-2">
              <div className="flex items-start justify-between gap-4">
                <h1 ref={setHeading} className="font-Outfit text-2xl font-normal text-black lg:text-3xl">{combo.nombre}</h1>
                <button
                  type="button"
                  title="Compartir"
                  onClick={() => void shareCombo(combo.nombre)}
                  className="hidden h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full bg-bg-light/80 px-4 font-Outfit text-sm text-black shadow-sm transition hover:bg-bg-light lg:flex">
                  <Share aria-hidden="true" className="h-4 w-4" />
                  Compartir
                </button>
              </div>
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 pt-2">
                <span className="font-Manrope text-4xl font-light text-black">{storeMoney.format(combo.precio)}</span>
                {savings > 0 && (
                  <span className="font-Manrope text-lg text-black/70 line-through">
                    {storeMoney.format(combo.precioSuelto)}
                  </span>
                )}
              </div>
              {savings > 0 && (
                <p className="font-Manrope text-sm text-alt-dark">
                  Ahorrás {storeMoney.format(savings)} frente a comprar las plantas por separado
                </p>
              )}
              {(combo.hasta || (available > 0 && available <= 5)) && (
                <p className="font-Manrope text-sm text-black/60">
                  {[
                    combo.hasta && `Disponible hasta el ${formatDay(combo.hasta)}`,
                    available > 0 && available <= 5 && `Quedan ${available}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </section>

            <section aria-labelledby="combo-includes" className="flex flex-col gap-3">
              <h2 id="combo-includes" className="font-Outfit text-xl font-medium text-black">
                Incluye
              </h2>
              <ul className="flex flex-col gap-2">
                {combo.plantas.map((plant) => {
                  const content = (
                    <>
                      <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-bg-order">
                        {plant.imagen ? (
                          <img src={productImageUrl(plant.imagen)} alt="" className="h-full w-full object-contain p-1" />
                        ) : (
                          <span className="text-xs text-black/50">Sin foto</span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1 font-Manrope text-sm text-black sm:text-base">
                        {plantName(plant)}
                      </span>
                      <span className="shrink-0 rounded-full bg-primary/40 px-3 py-1 font-Manrope text-sm text-primary-darkest">
                        x{plant.cantidad}
                      </span>
                    </>
                  );
                  // Las plantas ocultas se venden solo dentro del combo: no tienen ficha.
                  return (
                    <li key={plant.plantId}>
                      {plant.visible ? (
                        <Link
                          to={`/detalle/${plant.plantId}`}
                          className="flex items-center gap-3 rounded-xl bg-bg-dark/40 p-2 pr-3 transition hover:bg-bg-dark/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest">
                          {content}
                        </Link>
                      ) : (
                        <div className="flex items-center gap-3 rounded-xl bg-bg-dark/40 p-2 pr-3">{content}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>

            {available === 0 ? (
              <p className="rounded-xl bg-cancel/10 px-4 py-3 font-Manrope text-sm text-cancel" role="status">
                Sin stock por ahora. Volvé a mirar en unos días.
              </p>
            ) : (
              <section className="flex flex-col gap-3">
                <div className="flex items-center gap-4">
                  <QuantityStepper quantity={quantity} max={maxQuantity} onChange={setQuantity} />
                  <span className="font-Manrope text-sm text-black/70">
                    {available === 1 ? "1 disponible" : `${available} disponibles`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleOrderNow}
                  className={primaryPurchaseButton}>
                  Pedir ahora
                </button>
                <AddToCartButton key={combo.id} onAdd={handleAdd} isFull={isCartFull} />
                <InCartStatus
                  inCart={inCart}
                  full={
                    isCartFull
                      ? available > maxQuantity
                        ? "el máximo por pedido online"
                        : "todos los disponibles"
                      : undefined
                  }
                />
              </section>
            )}

            {combo.descripcion && (
              <section className="flex flex-col gap-2 pt-2">
                <hr className="border-t-2 border-black/50" />
                <h2 className="font-Outfit text-xl font-medium text-black">Sobre el combo</h2>
                <p className="whitespace-pre-line font-Manrope text-sm font-light text-black">{combo.descripcion}</p>
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
