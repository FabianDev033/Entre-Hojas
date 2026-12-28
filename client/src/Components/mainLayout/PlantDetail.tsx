import axios from "axios";
import { useEffect, useState } from "react";
import { Link, useParams, useNavigate, useSearchParams } from "react-router-dom";
import * as Images from "../../assets/images";
import {
  Share,
  Check,
} from "../../assets/icons";
import { AddToCartButton, ComboCollage, DetailHeader, DiscountBadge, FadeInImage, GalleryPhoto, ImageViewer, InCartStatus, LabelBadge, PhotoGallery, PlantDetailSkeleton, primaryPurchaseButton, QuantityStepper } from "../common";
import type { ComboCard } from "../../utils/combos";
import { PurchaseBar, QuantityModal, ShippingModal } from "../plantDetail";
import { useCart } from "../../contexts/CartContext";
import { productImageUrl } from "../../utils/productImage";
import { maxPerOrder } from "../../utils/orderLimits";
import { isProductAvailable, LOW_STOCK, stockLabel } from "../../utils/productAvailability";
import { API_BASE_URL } from "../../utils/apiBaseUrl";
import { sharePage } from "../../utils/sharePage";
import { isAutomaticLabel } from "../../utils/productLabels";
import { descriptionLines } from "../../utils/descriptionLines";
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
  const { cart, addItem } = useCart();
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
          setSelectedQuantity(Math.max(1, Math.min(requestedQuantity, maxPerOrder(response.data.stock))));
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
    setSelectedQuantity(1);
  }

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

  const [photo, setPhoto] = useState<HTMLElement | null>(null);
  const [heading, setHeading] = useState<HTMLElement | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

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
  const unitPrice = plant ? discountedUnit(plant.precio, plant.discount) : 0;
  const total = priceWithOffer(unitPrice, selectedQuantity, plant?.oferta).total;
  const listTotal = (plant?.precio ?? 0) * selectedQuantity;

  return (
    <main className="pb-24 bg-bg-light lg:bg-transparent lg:pt-8 lg:pb-16">
      {isLoading && <PlantDetailSkeleton />}
      {error && <p className="mt-6 font-Manrope text-black">{error}</p>}

      <DetailHeader
        title={plant ? `${plant.familia} ${plant.nombre}` : undefined}
        shareLabel="Compartir planta"
        onShare={() => plant && void sharePlant(`${plant.familia} ${plant.nombre}`)}
        photo={photo}
        heading={heading}
        searchable
        showCart
      />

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
          <section ref={setPhoto} className="relative lg:sticky lg:top-16">
            {(detailImages?.length ?? 0) > 0 ? (
              <>
                <PhotoGallery
                  frameClassName="aspect-square max-h-[70svh] sm:aspect-auto sm:h-96 sm:max-h-none"
                  onExpand={setViewerIndex}
                  slides={detailImages!.map((imagen, index) => ({
                    key: imagen.id,
                    content: (
                      <GalleryPhoto
                        src={productImageUrl(imagen.url)}
                        alt={plant.nombre}
                        cutout={imagen.tipo === "icon"}
                        onClick={() => setViewerIndex(index)}
                      />
                    ),
                    thumb: (
                      <FadeInImage src={productImageUrl(imagen.url)} alt="" className="h-full w-full object-cover" />
                    ),
                  }))}
                />

                <ImageViewer
                  index={viewerIndex}
                  onClose={() => setViewerIndex(null)}
                  images={detailImages!.map((imagen) => ({
                    src: productImageUrl(imagen.url) ?? "",
                    alt: plant.nombre,
                  }))}
                />
              </>
            ) : (
              <div className="w-full h-64 sm:h-80 lg:h-[34rem] flex items-center justify-center bg-transparent text-black/70 z-40">
                No hay imagenes disponibles
              </div>
            )}
          </section>
          <div className="flex flex-col gap-5">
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
              {plant.oferta && (
                <OfferNotice
                  offer={plant.oferta}
                  unit={unitPrice}
                  quantity={selectedQuantity}
                  max={maxQuantity}
                  onChoose={setSelectedQuantity}
                />
              )}
            </section>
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
                <button
                  type="button"
                  aria-haspopup="dialog"
                  className="w-fit font-Manrope font-semibold text-xs text-secondary/70 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                  onClick={() => {
                    setShowShippingModal(true);
                  }}>
                  Más detalles y forma de entrega
                </button>
              </div>
            </section>
            {plant.combos?.map((combo) => <ComboNotice key={combo.id} combo={combo} />)}
            <section className="flex flex-col gap-4 pt-2">
              <hr className="border-black/10" />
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
              {descripcion && (
                <p className="mt-2 whitespace-pre-line wrap-break-word font-Manrope text-sm leading-6 font-light text-black">
                  {descriptionLines(descripcion)}
                </p>
              )}
            </section>
          </div>
        </div>
      )}
      {!isLoading && plant && isProductAvailable(plant) && (
        <PurchaseBar
          key={plant.id}
          quantity={selectedQuantity}
          total={total}
          isFull={isCartFull}
          onAdd={handleAddToCart}
        />
      )}
      {showQuantityModal && plant && isProductAvailable(plant) && (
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
    </main>
  );
}

/** La planta también viene en un combo: muestra el combo y lleva a su ficha. */
function ComboNotice({ combo }: { combo: ComboCard }) {
  return (
    <Link
      to={`/combo/${combo.id}`}
      className="flex items-center gap-3 rounded-md border border-alt-dark/40 bg-alt-dark/10 p-2 pr-4 font-Manrope text-sm text-black transition-colors hover:bg-alt-dark/15">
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
    <div className="mt-2 flex flex-col gap-2 rounded-md border border-alt-dark/40 bg-alt-dark/10 px-4 py-3 font-Manrope text-sm text-black">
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
