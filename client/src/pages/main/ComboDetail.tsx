import axios from "axios";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AddCart, Arrow, Share } from "../../assets/icons";
import { ComboCollage, FadeInImage, PlantDetailSkeleton } from "../../Components/common";
import { useCart } from "../../contexts/CartContext";
import { API_BASE_URL } from "../../utils/apiBaseUrl";
import { comboSavings, plantName, type ComboDetail as Combo } from "../../utils/combos";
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
  const { addCombo } = useCart();
  const [combo, setCombo] = useState<Combo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [currentImage, setCurrentImage] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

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
        else setError("No pudimos cargar el combo. Intentá nuevamente más tarde.");
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };
    void loadCombo();
    return () => controller.abort();
  }, [id]);

  // Al pasar a otro combo, la cantidad y el aviso de "agregado" arrancan de cero.
  const [previousId, setPreviousId] = useState(id);
  if (previousId !== id) {
    setPreviousId(id);
    setQuantity(1);
    setAdded(false);
  }

  const available = combo?.disponibles ?? 0;
  const savings = combo ? comboSavings(combo) : 0;
  // La primera "foto" es siempre la portada o el collage; después, la galería.
  const slides = 1 + (combo?.imagenes.length ?? 0);

  const handleScroll = () => {
    const row = scrollRef.current;
    if (row) setCurrentImage(Math.round(row.scrollLeft / row.clientWidth));
  };

  const handleAdd = () => {
    if (!combo || available === 0) return;
    addCombo(combo.id, quantity);
    setAdded(true);
  };

  const handleOrderNow = () => {
    if (!combo || available === 0) return;
    navigate("/checkout", { state: { items: [], combos: [{ comboId: combo.id, quantity }] } });
  };

  return (
    <main className="bg-bg-light pb-24 lg:bg-transparent lg:pb-16 lg:pt-8">
      <div className="fixed inset-x-0 top-0 z-10 h-12 bg-primary shadow-md lg:hidden" />
      <header className="fixed inset-x-0 top-0 z-20 flex h-12 items-center justify-between px-3 sm:px-6 lg:hidden">
        <button
          type="button"
          aria-label="Volver"
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-2xl bg-primary/70"
          onClick={() => navigate(-1)}>
          <Arrow className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="Compartir combo"
          disabled={!combo}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-2xl bg-primary/70 disabled:cursor-default"
          onClick={() => combo && void shareCombo(combo.nombre)}>
          <Share className="h-4 w-4" />
        </button>
      </header>

      {isLoading && <PlantDetailSkeleton />}
      {error && <p className="mt-6 px-4 font-Manrope text-black">{error}</p>}
      {notFound && (
        <section className="flex flex-col items-center gap-4 px-4 py-16 text-center text-black">
          <h1 className="font-Outfit text-2xl">Este combo ya no está disponible</h1>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="cursor-pointer rounded-sm bg-primary-dark px-5 py-2 text-white">
            Volver al catálogo
          </button>
        </section>
      )}

      {!isLoading && combo && (
        <div className="mx-auto flex max-w-6xl animate-fade-in flex-col gap-6 px-4 sm:px-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-12 lg:px-8">
          <section className="relative lg:sticky lg:top-16">
            <div
              ref={scrollRef}
              onScroll={handleScroll}
              className="relative left-1/2 flex h-72 w-screen -translate-x-1/2 snap-x snap-mandatory overflow-x-auto scroll-smooth bg-bg-order shadow-[0_4px_4px_rgba(0,0,0,0.15)] scrollbar-none sm:h-96 lg:left-auto lg:aspect-square lg:h-auto lg:w-full lg:translate-x-0 lg:rounded-md">
              <div className={`w-full shrink-0 snap-center ${available === 0 ? "opacity-60 grayscale-50" : ""}`}>
                <ComboCollage name={combo.nombre} cover={combo.portada} plants={combo.plantas} />
              </div>
              {combo.imagenes.map((image) => (
                <FadeInImage
                  key={image.id}
                  src={productImageUrl(image.url)}
                  alt={combo.nombre}
                  className="w-full shrink-0 snap-center object-cover sm:object-contain"
                />
              ))}
            </div>
            {slides > 1 && (
              <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 gap-1">
                {Array.from({ length: slides }, (_, index) => (
                  <div
                    key={index}
                    className={`h-1 rounded-full shadow-lg transition-all duration-300 ease-in-out ${currentImage === index ? "w-2 bg-alt" : "w-1 bg-white"}`}
                  />
                ))}
              </div>
            )}
            <span className="absolute bottom-3 left-3 rounded-full bg-alt-dark px-3 py-1 font-Outfit text-sm text-white shadow-md lg:bottom-auto lg:left-4 lg:top-4">
              Combo
            </span>
          </section>

          <div className="flex flex-col gap-5">
            <section className="flex w-full flex-col gap-2">
              <div className="flex items-start justify-between gap-4">
                <h1 className="font-Outfit text-2xl font-normal text-black lg:text-3xl">{combo.nombre}</h1>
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
                  <span className="font-Manrope text-lg text-black/50 line-through">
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
              <p className="rounded-md bg-cancel/10 px-4 py-3 font-Manrope text-sm text-cancel" role="status">
                Sin stock por ahora. Volvé a mirar en unos días.
              </p>
            ) : (
              <section className="flex flex-col gap-3">
                <div className="flex h-12 items-center justify-between rounded-sm bg-bg-darker/40 px-2 font-Manrope text-sm text-black shadow-md">
                  <button
                    type="button"
                    aria-label="Uno menos"
                    disabled={quantity <= 1}
                    onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                    className="flex size-9 cursor-pointer items-center justify-center rounded-full text-xl disabled:cursor-default disabled:opacity-30">
                    −
                  </button>
                  <span aria-live="polite">
                    Cantidad: {quantity} <span className="text-black/50">({available} disponibles)</span>
                  </span>
                  <button
                    type="button"
                    aria-label="Uno más"
                    disabled={quantity >= available}
                    onClick={() => setQuantity((current) => Math.min(available, current + 1))}
                    className="flex size-9 cursor-pointer items-center justify-center rounded-full text-xl disabled:cursor-default disabled:opacity-30">
                    +
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleOrderNow}
                  className="flex h-10 cursor-pointer items-center justify-center rounded-sm bg-primary-dark/80 font-Outfit text-xl text-bg-light shadow-md lg:h-12">
                  <span className="font-light">Pedir ahora</span>
                </button>
                <button
                  type="button"
                  onClick={handleAdd}
                  className="flex h-10 cursor-pointer items-center justify-center rounded-sm bg-primary-dark/35 font-Outfit text-xl text-primary-dark shadow-md lg:h-12">
                  <AddCart className="-ml-4 mr-2" />
                  <span>{added ? "Agregado al carrito" : "Agregar al carrito"}</span>
                </button>
                {added && (
                  <span className="font-Manrope text-xs text-primary-dark" aria-live="polite">
                    Se guardó {quantity} {quantity === 1 ? "combo" : "combos"} en tu carrito.
                  </span>
                )}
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
    </main>
  );
}
