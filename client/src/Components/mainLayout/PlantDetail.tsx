import axios from "axios";
import { useEffect, useState, useRef } from "react";
import { Link, useParams, useNavigate, useSearchParams } from "react-router-dom";
import * as Images from "../../assets/images";
import {
  Search,
  Share,
  Arrow,
  Arrow2,
  AddCart,
  Check,
  Close,
} from "../../assets/icons";
import React from "react";
import { ComboCollage, DiscountBadge, FadeInImage, ImageViewer, PlantDetailSkeleton } from "../common";
import type { ComboCard } from "../../utils/combos";
import { QuantityModal, ShippingModal } from "../plantDetail";
import { useCart } from "../../contexts/CartContext";
import ProductSearch from "../common/ProductSearch";
import { productImageUrl } from "../../utils/productImage";
import { isProductAvailable } from "../../utils/productAvailability";
import { API_BASE_URL } from "../../utils/apiBaseUrl";
import { sharePage } from "../../utils/sharePage";
import {
  discountedUnit,
  priceWithOffer,
  storeMoney,
  type StoreOffer,
} from "../../utils/quantityOffer";

export interface PlantImage {
  id: number;
  url: string;
  tipo: string;
}

interface Plant {
  id: number;
  nombre: string;
  familia: string;
  stock: number;
  habilitado: boolean;
  precio: number;
  discount: number;
  etiqueta: string;
  origen: string;
  tipo: string;
  iluminacion: string;
  resistencia: string;
  tamano: string;
  cuidado: string;
  petFriendly: boolean | null;
  descripcion: string;
  imagenes: PlantImage[];
  /** Oferta por cantidad disponible hoy, si tiene. */
  oferta?: StoreOffer | null;
  /** Combos a la venta y con stock que llevan esta planta. */
  combos?: ComboCard[];
}

const sharePlant = (name: string) =>
  sharePage({
    title: `${name} · Entre Hojas`,
    text: `Mirá esta ${name} en Entre Hojas`,
  });

export default function PlantDetail({ id }: { id?: number }) {
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { id: idParam } = useParams();
  // El hero de la oferta llega con ?cantidad=3: la cantidad ya viene elegida.
  const [searchParams] = useSearchParams();
  const requestedQuantity = Number(searchParams.get("cantidad"));
  const selectedPlant = id ?? idParam;

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [plant, setPlant] = useState<Plant | null>(null);

  const [showQuantityModal, setShowQuantityModal] = useState(false);
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [showShippingModal, setShowShippingModal] = useState(false);

  const [hasAddedToCart, setHasAddedToCart] = useState(false);

  const [showSearch, setShowSearch] = useState(false);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const wasSearchOpen = useRef(false);

  useEffect(() => {
    const controller = new AbortController();

    const getPlantsByFamily = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const requestedPlant = selectedPlant;
        const response = await axios.get<Plant>(
          `${API_BASE_URL}/api/plantas/${encodeURIComponent(requestedPlant!)}`,
          { signal: controller.signal },
        );
        setPlant(response.data);
        if (Number.isInteger(requestedQuantity) && requestedQuantity > 1) {
          setSelectedQuantity(Math.max(1, Math.min(requestedQuantity, response.data.stock)));
        }
      } catch (requestError) {
        if (!axios.isCancel(requestError)) {
          setPlant(null);
          setError(
            "No pudimos cargar las plantas. Intentá nuevamente más tarde.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void getPlantsByFamily();

    return () => controller.abort();
  }, [selectedPlant, requestedQuantity]);

  // Reset per-plant UI state while rendering, so the new plant never shows stale state.
  const [previousPlant, setPreviousPlant] = useState(selectedPlant);
  if (previousPlant !== selectedPlant) {
    setPreviousPlant(selectedPlant);
    setHasAddedToCart(false);
    setShowSearch(false);
  }

  useEffect(() => {
    if (showSearch) {
      wasSearchOpen.current = true;
    } else if (wasSearchOpen.current) {
      searchButtonRef.current?.focus();
      wasSearchOpen.current = false;
    }
  }, [showSearch]);

  const details = [
    { label: "Origen", value: plant?.origen },
    { label: "Tipo", value: plant?.tipo },
    { label: "Iluminacion", value: plant?.iluminacion },
    { label: "Resistencia", value: plant?.resistencia },
    { label: "Tamaño", value: plant?.tamano },
    { label: "Cuidados", value: plant?.cuidado },
    {
      label: "Apta para mascotas",
      value:
        plant?.petFriendly == null
          ? "Sin especificar"
          : plant.petFriendly
            ? "Sí"
            : "No",
    },
  ];

  const [currentImage, setCurrentImage] = useState(0);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const handleScroll = () => {
    if (!scrollRef.current) return;

    const index = Math.round(
      scrollRef.current.scrollLeft / scrollRef.current.clientWidth,
    );

    setCurrentImage(index);
  };

  const handleNavigate = (name: string) => {
    if (name) {
      navigate(`/categories/${name}`);
    }
  };

  const handleAddToCart = () => {
    if (!plant || !isProductAvailable(plant)) return;

    addItem(plant.id, selectedQuantity);
    setHasAddedToCart(true);
  };

  const handleOrderNow = () => {
    if (!plant || !isProductAvailable(plant)) return;

    navigate("/checkout", {
      state: {
        items: [
          {
            plantId: plant.id,
            quantity: selectedQuantity,
          },
        ],
      },
    });
  };
  const descripcion =
    plant?.descripcion === "Descripcion"
      ? "El Potus Variegado es una de las plantas de interior más apreciadas por su elegante follaje verde con manchas y vetas en tonos crema o blanco. Su crecimiento vigoroso y su fácil mantenimiento la convierten en una excelente opción tanto para principiantes como para amantes de las plantas. Se adapta muy bien a espacios interiores con buena iluminación indirecta y requiere riegos moderados, permitiendo que el sustrato se seque ligeramente entre riegos. Puede cultivarse en macetas colgantes o guiarse como trepadora, aportando frescura y un toque natural a cualquier ambiente. Su combinación de colores y su resistencia hacen del Potus Variegado una de las plantas más versátiles y decorativas para el hogar u oficina"
      : plant?.descripcion;
  // La galería muestra las fotos de la ficha, no la miniatura de la tarjeta.
  // Si la planta solo tiene miniatura, se muestra esa para no dejar la ficha vacía.
  const galleryImages = plant?.imagenes.filter(
    (imagen) => imagen.tipo === "detail",
  );
  const detailImages = galleryImages?.length
    ? galleryImages
    : plant?.imagenes.filter((imagen) => imagen.tipo === "icon");
  const calcPrice = (price: number, discount: number) => {
    return price - price * (discount / 100);
  };

  return (
    <main className="pb-24 bg-bg-light lg:bg-transparent lg:pt-8 lg:pb-16">
      {isLoading && <PlantDetailSkeleton />}
      {error && <p className="mt-6 font-Manrope text-black">{error}</p>}

      <div className="fixed inset-x-0 top-0 z-0 h-12 bg-primary shadow-md lg:hidden" />
      <header
        className="fixed inset-x-0 top-0 z-20 flex h-12 items-center justify-between px-3 sm:px-6 lg:hidden"
        onBlur={(event) => {
          const nextFocus = event.relatedTarget;
          if (
            showSearch &&
            (!(nextFocus instanceof Node) ||
              !event.currentTarget.contains(nextFocus))
          ) {
            setShowSearch(false);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setShowSearch(false);
        }}>
        <button
          type="button"
          aria-label="Volver"
          className="z-20 flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-2xl bg-primary/70"
          onClick={() => navigate(-1)}>
          <Arrow className="h-4 w-4" />
        </button>

        <div
          className={`absolute inset-y-0 left-14 right-3 z-10 flex items-center gap-2 origin-right transition-[opacity,transform] duration-200 ease-out sm:left-16 sm:right-6 ${
            showSearch
              ? "scale-x-100 opacity-100"
              : "pointer-events-none scale-x-95 opacity-0"
          }`}
          inert={!showSearch}>
          <ProductSearch expanded focusOnOpen={showSearch} />
          <button
            type="button"
            aria-label="Cerrar buscador"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-2xl bg-primary/70"
            onClick={() => setShowSearch(false)}>
            <Close className="h-4 w-4" />
          </button>
        </div>

        <div
          className={`ml-auto flex items-center gap-3 transition-[opacity,transform] duration-200 ease-out ${
            showSearch
              ? "pointer-events-none scale-95 opacity-0"
              : "scale-100 opacity-100"
          }`}
          aria-hidden={showSearch}>
          <button
            type="button"
            ref={searchButtonRef}
            aria-label="Abrir buscador"
            aria-expanded={showSearch}
            tabIndex={showSearch ? -1 : 0}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-2xl bg-primary/70"
            onClick={() => setShowSearch(true)}>
            <Search className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Compartir planta"
            tabIndex={showSearch ? -1 : 0}
            disabled={!plant}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-2xl bg-primary/70 disabled:cursor-default"
            onClick={() => plant && void sharePlant(`${plant.familia} ${plant.nombre}`)}>
            <Share className="h-4 w-4" />
          </button>
        </div>
      </header>

      {!isLoading && plant && !isProductAvailable(plant) && (
        <section className="flex flex-col items-center gap-4 px-4 py-16 text-center text-black">
          <h1 className="font-Outfit text-2xl">Este producto está sin stock</h1>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="rounded-sm bg-primary-dark px-5 py-2 text-white cursor-pointer">
            Volver al catálogo
          </button>
        </section>
      )}
      {!isLoading && plant && isProductAvailable(plant) && (
        <div className="mx-auto flex max-w-6xl animate-fade-in flex-col gap-6 px-4 sm:px-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-12 lg:px-8">
          <section className="relative lg:sticky lg:top-16">
            {(detailImages?.length ?? 0) > 0 ? (
              <>
                <div
                  ref={scrollRef}
                  onScroll={handleScroll}
                  className="relative left-1/2 w-screen -translate-x-1/2 h-64 sm:h-80 flex overflow-x-auto snap-x snap-mandatory scroll-smooth scrollbar-none shadow-[0_4px_4px_rgba(0,0,0,0.15)] lg:left-auto lg:w-full lg:translate-x-0 lg:h-full lg:rounded-md">
                  {detailImages?.map((imagen, index) => (
                    <FadeInImage
                      key={imagen.id}
                      src={productImageUrl(imagen.url)}
                      alt={plant.nombre}
                      onClick={() => setViewerIndex(index)}
                      className="w-full shrink-0 snap-center cursor-zoom-in object-cover sm:object-contain"
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setViewerIndex(currentImage)}
                  aria-label="Ver foto en pantalla completa"
                  className="absolute right-3 bottom-3 z-20 flex size-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden="true">
                    <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
                  </svg>
                </button>

                <ImageViewer
                  index={viewerIndex}
                  onClose={() => setViewerIndex(null)}
                  images={detailImages!.map((imagen) => ({
                    src: productImageUrl(imagen.url) ?? "",
                    alt: plant.nombre,
                  }))}
                />

                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1 z-20">
                  {detailImages?.map((_, index) => (
                    <div
                      key={index}
                      className={`h-1 w-1 rounded-full transition-all duration-300 ease-in-out shadow-lg ${
                        currentImage === index ? "bg-alt w-2" : "bg-white"
                      }`}
                    />
                  ))}
                </div>
              </>
            ) : (
              <div className="w-full h-64 sm:h-80 lg:h-[34rem] flex items-center justify-center bg-transparent text-black/70 z-40">
                No hay imagenes disponibles
              </div>
            )}
          </section>
          <div className="flex flex-col gap-5">
            <section className="w-full flex flex-col gap-2">
              <span
                className="font-Outfit font-normal text-xs text-alt-dark cursor-pointer lg:text-sm"
                onClick={() => handleNavigate(plant.familia)}>
                Ver mas plantas {plant.familia}
              </span>
              <div className="flex items-start justify-between gap-4">
                <h1 className="font-Outfit font-normal text-xl text-black lg:text-3xl">
                  {plant.familia} {plant.nombre}
                </h1>
                <button
                  type="button"
                  title="Compartir"
                  onClick={() => void sharePlant(`${plant.familia} ${plant.nombre}`)}
                  className="hidden h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full bg-bg-light/80 px-4 font-Outfit text-sm text-black shadow-sm transition hover:bg-bg-light lg:flex">
                  <Share aria-hidden="true" className="h-4 w-4" />
                  Compartir
                </button>
              </div>
              <div className="flex flex-wrap gap-4 items-center pt-2">
                <span className="font-Manrope font-light text-4xl text-black">
                  ${" "}
                  {calcPrice(plant.precio, plant.discount).toLocaleString(
                    "es-AR",
                  )}{" "}
                </span>
                <DiscountBadge discount={plant.discount} size={"big"} />
              </div>
              {plant.oferta && (
                <OfferNotice
                  offer={plant.oferta}
                  unit={discountedUnit(plant.precio, plant.discount)}
                  quantity={selectedQuantity}
                  stock={plant.stock}
                  onChoose={setSelectedQuantity}
                />
              )}
              {plant.combos?.map((combo) => <ComboNotice key={combo.id} combo={combo} />)}
            </section>
            <section className="flex flex-col gap-3">
              <div className="flex gap-2 items-center text-center">
                <span className="font-Manrope font-light text-sm">
                  Medios de pago
                </span>
                <img
                  src={Images.BnaIcon}
                  alt="Banco de la nacion argentina"
                  className="h-3"
                />
                <img
                  src={Images.MercadoPagoIcon}
                  alt="Mercado Pago"
                  className="h-5"
                />
                <img src={Images.CashIcon} alt="Efectivo" className="h-5" />
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-Manrope font-semibold text-sm text-secondary">
                  Envio gratis
                </span>
                <span
                  className="font-Manrope font-semibold text-xs text-secondary/70 cursor-pointer"
                  onClick={() => {
                    setShowShippingModal(true);
                  }}>
                  Mas detalles y forma de entrega
                </span>
              </div>
            </section>
            <section className="flex flex-col gap-3">
              <span className="font-Manrope font-semibold  text-sm text-black">
                Stock Disponible
              </span>
              <div
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-2 sm:grid-cols-3 sm:gap-0 place-items-center font-Manrope font-light text-black text-sm bg-bg-darker/40 h-10 lg:h-12 px-2 shadow-md rounded-sm cursor-pointer"
                onClick={() => {
                  setShowQuantityModal(true);
                }}>
                <span className="justify-self-start whitespace-nowrap">
                  Cantidad: {selectedQuantity}
                </span>
                <span className="truncate text-black/50">
                  (+{plant.stock} disponible)
                </span>
                <Arrow2 className="text-alt justify-self-end self-center h-5 w-5" />
              </div>
            </section>
            <section className="flex flex-col gap-3">
              <button
                type="button"
                onClick={handleOrderNow}
                className="h-10 lg:h-12 flex justify-center items-center bg-primary-dark/80 text-bg-light font-Outfit text-xl rounded-sm shadow-md cursor-pointer">
                <span className="font-light">Pedir ahora</span>
              </button>
              <button
                type="button"
                onClick={handleAddToCart}
                className="h-10 lg:h-12 flex justify-center items-center bg-primary-dark/35 text-primary-dark font-Outfit text-xl rounded-sm shadow-md cursor-pointer">
                <AddCart className="mr-2 -ml-4" />
                <span className="font-normal">
                  {hasAddedToCart
                    ? "Agregado al carrito"
                    : "Agregar al carrito"}
                </span>
              </button>
              {hasAddedToCart && (
                <span
                  className="font-Manrope text-xs text-primary-dark"
                  aria-live="polite">
                  Se guardó {selectedQuantity}{" "}
                  {selectedQuantity === 1 ? "unidad" : "unidades"} en tu
                  carrito.
                </span>
              )}
            </section>
            <section className="flex flex-col gap-4 pt-2">
              <hr className="border-t-2 border-black/50"></hr>
              <span className="font-Outfit font-medium text-black text-xl ">
                Detalles de producto
              </span>
              <div className="flex flex-col gap-3">
                {details.map((detail) => (
                  <div
                    key={detail.label}
                    className="flex gap-1 items-center font-Manrope font-normal text-sm text-black">
                    <div className="bg-bg-darker/40 flex justify-center items-center w-7 h-7 rounded-2xl">
                      <Check className="" />
                    </div>
                    <span className="ml-2">
                      {detail.label}:
                    </span>
                    <span className="font-bold">
                      {detail.value}
                    </span>
                  </div>
                ))}
              </div>
              <span className="font-Manrope font-light text-black text-xs mt-2">
                {descripcion?.split(". ").map((sentence, index) => (
                  <React.Fragment key={index}>
                    {sentence}.
                    <br />
                  </React.Fragment>
                ))}
              </span>
            </section>
          </div>
        </div>
      )}
      {showQuantityModal && plant && isProductAvailable(plant) && (
        <QuantityModal
          onClose={() => {
            setShowQuantityModal(false);
          }}
          setSelectedQuantity={setSelectedQuantity}
          selectedQuantity={selectedQuantity}
          unit={discountedUnit(plant.precio, plant.discount)}
          stock={plant.stock}
          offer={plant.oferta}
        />
      )}
      {showShippingModal && (
        <ShippingModal
          onClose={() => {
            setShowShippingModal(false);
          }}
        />
      )}
    </main>
  );
}

/** La planta también viene en un combo: muestra el combo y lleva a su ficha. */
function ComboNotice({ combo }: { combo: ComboCard }) {
  return (
    <Link
      to={`/combo/${combo.id}`}
      className="mt-2 flex items-center gap-3 rounded-md border border-alt-dark/40 bg-alt-dark/10 p-2 pr-4 font-Manrope text-sm text-black transition-colors hover:bg-alt-dark/15">
      <span className="size-14 shrink-0 overflow-hidden rounded-sm">
        <ComboCollage name={combo.nombre} cover={combo.portada} plants={combo.plantas} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate">
          <span className="font-semibold text-alt-dark">En combo:</span> {combo.nombre}
        </span>
        <span>
          <span className="font-semibold">{storeMoney.format(combo.precio)}</span>{" "}
          {combo.precioSuelto > combo.precio && (
            <span className="text-black/50 line-through">{storeMoney.format(combo.precioSuelto)}</span>
          )}
        </span>
      </span>
      <span className="shrink-0 font-semibold text-alt-dark">Ver combo</span>
    </Link>
  );
}

/**
 * Aviso de la oferta por cantidad en la ficha. Muestra el precio del pack contra el normal; si todavía no se eligió esa cantidad,
 * invita a elegirla con un botón.
 */
function OfferNotice({
  offer,
  unit,
  quantity,
  stock,
  onChoose,
}: {
  offer: StoreOffer;
  unit: number;
  quantity: number;
  stock: number;
  onChoose: (quantity: number) => void;
}) {
  const pricing = priceWithOffer(unit, quantity, offer);
  return (
    <div className="mt-2 flex flex-col gap-2 rounded-md border border-alt-dark/40 bg-alt-dark/10 px-4 py-3 font-Manrope text-sm text-black">
      <p>
        <span className="font-semibold text-alt-dark">Oferta:</span> llevando {offer.cantidad} pagás{" "}
        <span className="font-semibold">{storeMoney.format(offer.precio)}</span>{" "}
        <span className="text-black/50 line-through">{storeMoney.format(unit * offer.cantidad)}</span>
        {offer.cupo != null && offer.cupo <= 5 && (
          <span className="text-black/60"> · Quedan {offer.cupo} packs</span>
        )}
      </p>
      {pricing.packs === 0 && stock >= offer.cantidad && (
          <button
            type="button"
            onClick={() => onChoose(offer.cantidad)}
            className="w-fit cursor-pointer font-semibold text-alt-dark underline">
            Elegir {offer.cantidad} unidades
          </button>
      )}
    </div>
  );
}
