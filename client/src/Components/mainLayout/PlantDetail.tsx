import axios from "axios";
import { useEffect, useState } from "react";
import { Link, useParams, useNavigate, useSearchParams } from "react-router-dom";
import { Share } from "../../assets/icons";
import { AddToCartButton, ComboCollage, DetailError, DetailGone, DetailHeader, DiscountBadge, FadeInImage, GalleryPhoto, ImageViewer, InCartStatus, LabelBadge, PhotoGallery, PlantDetailSkeleton, primaryPurchaseButton, QuantityStepper } from "../common";
import type { ComboCard } from "../../utils/combos";
import { DeliveryInfo, NoPhoto, PlantDescription, PlantFeatures, PurchaseBar, QuantityModal, ShippingModal } from "../plantDetail";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useCart } from "../../contexts/CartContext";
import { productImageUrl } from "../../utils/productImage";
import { maxPerOrder } from "../../utils/orderLimits";
import { isProductAvailable, LOW_STOCK, stockLabel } from "../../utils/productAvailability";
import { API_BASE_URL } from "../../utils/apiBaseUrl";
import { photoLabel } from "../../utils/photoLabel";
import { sharePage } from "../../utils/sharePage";
import { isAutomaticLabel } from "../../utils/productLabels";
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
  etiqueta: string | null;
  origen: string | null;
  tipo: string;
  iluminacion: string | null;
  resistencia: string | null;
  tamano: string | null;
  cuidado: string | null;
  petFriendly: boolean | null;
  descripcion: string | null;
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
  const { cart, addItem } = useCart();
  const { id: idParam } = useParams();
  // El hero de la oferta llega con ?cantidad=3: la cantidad ya viene elegida.
  const [searchParams] = useSearchParams();
  const requestedQuantity = Number(searchParams.get("cantidad"));
  const selectedPlant = id ?? idParam;

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [plant, setPlant] = useState<Plant | null>(null);

  const [showQuantityModal, setShowQuantityModal] = useState(false);
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [showShippingModal, setShowShippingModal] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    const getPlantsByFamily = async () => {
      setIsLoading(true);
      setError(null);
      setNotFound(false);

      try {
        const requestedPlant = selectedPlant;
        const response = await axios.get<Plant>(
          `${API_BASE_URL}/api/plantas/${encodeURIComponent(requestedPlant!)}`,
          { signal: controller.signal },
        );
        setPlant(response.data);
        if (Number.isInteger(requestedQuantity) && requestedQuantity > 1) {
          setSelectedQuantity(Math.max(1, Math.min(requestedQuantity, maxPerOrder(response.data.stock))));
        }
      } catch (requestError) {
        if (!axios.isCancel(requestError)) {
          setPlant(null);
          // Una planta borrada u oculta responde 404: reintentar no sirve.
          if (axios.isAxiosError(requestError) && requestError.response?.status === 404) setNotFound(true);
          else setError("No pudimos cargar la planta. Revisá tu conexión y probá de nuevo.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void getPlantsByFamily();

    return () => controller.abort();
  }, [selectedPlant, requestedQuantity, attempt]);

  // Reset per-plant UI state while rendering, so the new plant never shows stale state.
  const [previousPlant, setPreviousPlant] = useState(selectedPlant);
  if (previousPlant !== selectedPlant) {
    setPreviousPlant(selectedPlant);
    setSelectedQuantity(1);
  }

  const [photo, setPhoto] = useState<HTMLElement | null>(null);
  const [heading, setHeading] = useState<HTMLElement | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  usePageTitle(plant ? `${plant.familia} ${plant.nombre}` : undefined);

  const isAvailable = plant !== null && isProductAvailable(plant);
  const maxQuantity = maxPerOrder(plant?.stock ?? 0);
  const inCart = cart.find(({ plantId }) => plantId === plant?.id)?.quantity ?? 0;
  const isCartFull = inCart >= maxQuantity;

  const handleAddToCart = () => {
    if (!plant || !isProductAvailable(plant)) return;

    addItem(plant.id, selectedQuantity, maxQuantity);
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
  // La galería muestra las fotos de la ficha, no la miniatura de la tarjeta.
  // Si la planta solo tiene miniatura, se muestra esa para no dejar la ficha vacía.
  const galleryImages = plant?.imagenes.filter(
    (imagen) => imagen.tipo === "detail",
  );
  const detailImages = galleryImages?.length
    ? galleryImages
    : plant?.imagenes.filter((imagen) => imagen.tipo === "icon");
  const unitPrice = plant ? discountedUnit(plant.precio, plant.discount) : 0;
  const total = priceWithOffer(unitPrice, selectedQuantity, plant?.oferta).total;
  const listTotal = (plant?.precio ?? 0) * selectedQuantity;

  return (
    <div className="bg-bg-light md:max-lg:pt-20 lg:bg-transparent lg:pt-8 lg:pb-16">
      {isLoading && <PlantDetailSkeleton />}
      {!isLoading && error && <DetailError message={error} onRetry={() => setAttempt((current) => current + 1)} />}
      {!isLoading && notFound && <DetailGone title="Esta planta ya no está disponible" />}

      <DetailHeader
        title={plant ? `${plant.familia} ${plant.nombre}` : undefined}
        shareLabel="Compartir planta"
        onShare={() => plant && void sharePlant(`${plant.familia} ${plant.nombre}`)}
        photo={photo}
        heading={heading}
        searchable
        showCart
      />

      {!isLoading && plant && (
        <div className="mx-auto flex max-w-6xl animate-fade-in flex-col px-4 sm:px-6 md:grid md:grid-cols-2 md:items-start md:gap-6 lg:gap-12 lg:px-8">
          {/* En el celu la foto queda quieta de fondo y la tarjeta de abajo sube y la tapa. */}
          <section
            className={`sticky top-0 z-0 max-md:[--photo-covered:1.5rem] md:top-20 lg:top-16 ${isAvailable ? "" : "opacity-80 grayscale-50"}`}>
            {(detailImages?.length ?? 0) > 0 ? (
              <>
                <PhotoGallery
                  frameClassName="h-[calc(min(100vw,70svh)+var(--photo-covered))] sm:h-[calc(24rem+var(--photo-covered))]"
                  onExpand={setViewerIndex}
                  slides={detailImages!.map((imagen, index) => ({
                    key: imagen.id,
                    content: (
                      <GalleryPhoto
                        src={productImageUrl(imagen.url)}
                        alt={photoLabel(`${plant.familia} ${plant.nombre}`, index, detailImages!.length)}
                        cutout={imagen.tipo === "icon"}
                        priority={index === 0}
                        onClick={() => setViewerIndex(index)}
                      />
                    ),
                    thumb: (
                      <FadeInImage src={productImageUrl(imagen.url)} alt="" loading="lazy" fetchPriority="low" className="h-full w-full object-cover" />
                    ),
                  }))}
                />

                <ImageViewer
                  index={viewerIndex}
                  onClose={() => setViewerIndex(null)}
                  images={detailImages!.map((imagen, index) => ({
                    src: productImageUrl(imagen.url) ?? "",
                    alt: photoLabel(`${plant.familia} ${plant.nombre}`, index, detailImages!.length),
                  }))}
                />
              </>
            ) : (
              <NoPhoto name={`${plant.familia} ${plant.nombre}`} />
            )}
          </section>
          <div className="relative z-10 flex flex-col gap-5 max-lg:pb-28 max-md:-mx-4 max-md:-mt-6 max-md:min-h-svh max-md:rounded-t-3xl max-md:bg-bg-light max-md:px-4 max-md:pt-5 max-md:shadow-[0_-6px_20px_rgba(0,0,0,0.12)] sm:max-md:-mx-6 sm:max-md:px-6">
            {/* Termina donde terminan las esquinas redondeadas: cuando pasa detrás del header, abajo ya no
                asoma la foto. En tablet no hay foto detrás del header: al estar oculta, el header es siempre una barra. */}
            <div ref={setPhoto} aria-hidden="true" className="absolute -top-4 h-10 w-px md:hidden" />
            <section className="w-full flex flex-col gap-2">
              <Link
                to={`/categories/${encodeURIComponent(plant.familia)}`}
                className="-my-2 flex min-h-11 w-fit items-center font-Outfit text-sm text-alt-dark focus-visible:outline-2 focus-visible:outline-alt-dark lg:text-primary-darkest">
                Ver más plantas {plant.familia}
              </Link>
              <div className="flex items-start justify-between gap-4">
                <h1 ref={setHeading} className="min-w-0 font-Outfit text-2xl leading-8 font-medium wrap-break-word text-black lg:text-3xl lg:leading-10">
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
              {plant.etiqueta && !isAutomaticLabel(plant.etiqueta) && <div className="my-1"><LabelBadge label={plant.etiqueta} /></div>}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-Manrope text-3xl text-black">{storeMoney.format(unitPrice)}</span>
                {plant.discount > 0 && (
                  <span className="font-Manrope text-lg text-black/70 line-through">
                    <span className="sr-only">Antes </span>
                    {storeMoney.format(plant.precio)}
                  </span>
                )}
                <DiscountBadge discount={plant.discount} size={"big"} />
              </div>
              {isAvailable && plant.oferta && (
                <OfferNotice
                  offer={plant.oferta}
                  unit={unitPrice}
                  quantity={selectedQuantity}
                  max={maxQuantity}
                  onChoose={setSelectedQuantity}
                />
              )}
            </section>
            {isAvailable ? (
              <>
                <section className="flex items-center gap-4">
                  <QuantityStepper
                    quantity={selectedQuantity}
                    max={maxQuantity}
                    onChange={setSelectedQuantity}
                    onOpen={() => setShowQuantityModal(true)}
                  />
                  <span
                    className={`font-Manrope text-sm ${plant.stock <= LOW_STOCK ? "font-semibold text-alt-dark" : "text-black/70"}`}>
                    {stockLabel(plant.stock)}
                  </span>
                  {/* En celu y tablet el total va en la barra de compra. */}
                  {selectedQuantity > 1 && (
                    <span className="ml-auto hidden items-baseline gap-2 font-Manrope lg:flex">
                      {listTotal > total && (
                        <span className="text-sm text-black/70 line-through">{storeMoney.format(listTotal)}</span>
                      )}
                      <span className="text-xl font-medium text-black">{storeMoney.format(total)}</span>
                    </span>
                  )}
                </section>
                <section className="flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={handleOrderNow}
                    className={`${primaryPurchaseButton} max-lg:bg-primary/45 max-lg:text-primary-darkest max-lg:hover:bg-primary/65`}>
                    Pedir ahora
                  </button>
                  <div className="hidden lg:block">
                    <AddToCartButton key={plant.id} onAdd={handleAddToCart} isFull={isCartFull} />
                  </div>
                  <InCartStatus
                    inCart={inCart}
                    full={
                      isCartFull
                        ? plant.stock > maxQuantity
                          ? "el máximo por pedido online"
                          : plant.stock === 1
                            ? "la única disponible"
                            : "todas las disponibles"
                        : undefined
                    }
                  />
                </section>
                <DeliveryInfo onOpen={() => setShowShippingModal(true)} />
              </>
            ) : (
              <>
                <p role="status" className="rounded-xl bg-cancel/10 px-4 py-3 font-Manrope text-base text-cancel lg:bg-bg-light">
                  Sin stock por ahora.
                </p>
                <Link to={`/categories/${encodeURIComponent(plant.familia)}`} className={primaryPurchaseButton}>
                  Ver otras plantas {plant.familia}
                </Link>
              </>
            )}
            {plant.combos?.map((combo) => <ComboNotice key={combo.id} combo={combo} />)}
            <PlantFeatures {...plant} />
            {plant.descripcion?.trim() && <PlantDescription key={plant.id} text={plant.descripcion} />}
          </div>
        </div>
      )}
      {!isLoading && plant && isAvailable && (
        <PurchaseBar
          key={plant.id}
          quantity={selectedQuantity}
          total={total}
          isFull={isCartFull}
          onAdd={handleAddToCart}
        />
      )}
      {showQuantityModal && plant && isAvailable && (
        <QuantityModal
          name={`${plant.familia} ${plant.nombre}`}
          onClose={() => {
            setShowQuantityModal(false);
          }}
          setSelectedQuantity={setSelectedQuantity}
          selectedQuantity={selectedQuantity}
          unit={unitPrice}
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
    </div>
  );
}

/** La planta también viene en un combo: muestra el combo y lleva a su ficha. */
function ComboNotice({ combo }: { combo: ComboCard }) {
  return (
    <Link
      to={`/combo/${combo.id}`}
      className="flex items-center gap-3 rounded-xl border border-alt-dark/40 bg-alt-dark/10 p-2 pr-4 font-Manrope text-sm text-black transition-colors hover:bg-alt-dark/15">
      <span className="size-14 shrink-0 overflow-hidden rounded-lg">
        <ComboCollage name={combo.nombre} cover={combo.portada} plants={combo.plantas} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate">
          <span className="font-semibold text-alt-dark">En combo:</span> {combo.nombre}
        </span>
        <span>
          <span className="font-semibold">{storeMoney.format(combo.precio)}</span>{" "}
          {combo.precioSuelto > combo.precio && (
            <span className="text-black/70 line-through">{storeMoney.format(combo.precioSuelto)}</span>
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
  max,
  onChoose,
}: {
  offer: StoreOffer;
  unit: number;
  quantity: number;
  /** Lo máximo que se puede elegir online. */
  max: number;
  onChoose: (quantity: number) => void;
}) {
  const pricing = priceWithOffer(unit, quantity, offer);
  return (
    <div className="mt-2 flex flex-col gap-2 rounded-xl border border-alt-dark/40 bg-alt-dark/10 px-4 py-3 font-Manrope text-sm text-black">
      <p>
        <span className="font-semibold text-alt-dark">Oferta:</span> llevando {offer.cantidad} pagás{" "}
        <span className="font-semibold">{storeMoney.format(offer.precio)}</span>{" "}
        <span className="text-black/70 line-through">{storeMoney.format(unit * offer.cantidad)}</span>
        {offer.cupo != null && offer.cupo <= 5 && (
          <span className="text-black/70"> · Quedan {offer.cupo} packs</span>
        )}
      </p>
      {pricing.packs === 0 && max >= offer.cantidad && (
          <button
            type="button"
            onClick={() => onChoose(offer.cantidad)}
            className="-my-2 flex min-h-11 w-fit cursor-pointer items-center font-semibold text-alt-dark underline underline-offset-4">
            Elegir {offer.cantidad} unidades
          </button>
      )}
    </div>
  );
}
