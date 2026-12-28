import axios from "axios";
import { useEffect, useState } from "react";
import { productImageUrl } from "../../utils/productImage";
import { ComboBadge, DiscountBadge, FadeInImage, LabelBadge, OfferBadge, ProductGridSkeleton } from "../common";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { filterPlants } from "../../utils/productSearch";
import { isProductAvailable } from "../../utils/productAvailability";
import { Cart, NoStock } from "../../assets/icons";
import { API_BASE_URL } from "../../utils/apiBaseUrl";
import { useCart } from "../../contexts/CartContext";
import { toast } from "react-toastify";
import { maxPerOrder } from "../../utils/orderLimits";
import { shortName } from "../../utils/shortName";
export interface Plant {
  id: number;
  stock: number;
  habilitado: boolean;
  name: string;
  family?: string | null;
  price: number;
  image: string | null;
  discount: number;
  label: string;
  labels?: string[];
  /** Oferta por cantidad disponible ("3 por $18.000"). */
  offer?: { quantity: number; price: number } | null;
  /** Primer combo disponible que lleva esta planta. */
  combo?: { id: number; nombre: string } | null;
}


export default function ProductList({
  family,
  showTitle = true,
  titleOverride,
  showQuickAdd = true,
  compactMobileCards = false,
}: {
  family?: string;
  showTitle?: boolean;
  titleOverride?: string;
  showQuickAdd?: boolean;
  compactMobileCards?: boolean;
}) {
  const { addItem } = useCart();
  const [searchParams] = useSearchParams();
  const query = (searchParams.get("q") ?? "").trim();

  const { family: familyParam } = useParams();
  const [list, setList] = useState<Plant[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const selectedFamily = family ?? familyParam;

  useEffect(() => {
    const controller = new AbortController();

    const getPlantsByFamily = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const requestedFamily =
          selectedFamily === "Ofertas"
            ? "AllPlants"
            : selectedFamily === "Todo"
              ? "AllPlants"
              : selectedFamily;
        const response = await axios.get<Plant[]>(
          `${API_BASE_URL}/api/plantas/familia/${encodeURIComponent(requestedFamily!)}`,
          { signal: controller.signal },
        );
        setList(
          selectedFamily === "Ofertas"
            ? response.data.filter(
                (plant) =>
                  Boolean(plant.offer) ||
                  (plant.labels ?? [plant.label]).includes("oferta"),
              )
            : response.data,
        );
      } catch (requestError) {
        if (!axios.isCancel(requestError)) {
          setList([]);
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
  }, [selectedFamily]);

  const filteredPlants = filterPlants(list, query);
  const title = query
    ? `Resultados para “${query}”`
    : (titleOverride ??
      (selectedFamily === "AllPlants"
        ? ""
        : selectedFamily === "Offers"
          ? "Ofertas"
          : selectedFamily));

  const calcPrice = (price: number, discount: number) => {
    return price - price * (discount / 100);
  };

  // Bloque y no flex: en Safari de iPhone (WebKit viejo) una grilla dentro de
  // un flex en columna calculaba las filas sin la altura de la imagen
  // (aspect-ratio) y las tarjetas quedaban aplastadas.
  return (
    <section className="min-h-[calc(100svh-64px)] w-full pt-0">
      {showTitle && title && (
        <h2 className="mx-auto w-full max-w-6xl px-4 font-Outfit text-3xl font-medium text-primary-darkest sm:px-6 sm:text-4xl lg:px-8 lg:pt-4 lg:text-2xl">
          {title}
        </h2>
      )}

      {isLoading && <ProductGridSkeleton compact={compactMobileCards} />}
      {error && (
        <p className="mx-auto mt-6 w-fit max-w-full px-4 font-Manrope text-black" role="alert">
          {error}
        </p>
      )}
      {!isLoading && !error && filteredPlants.length === 0 && (
        <p className="mx-auto mt-6 w-fit max-w-full px-4 font-Manrope text-black" role="status">
          {query
            ? "No encontramos plantas con esa búsqueda. Probá con otro nombre."
            : "No hay plantas disponibles."}
        </p>
      )}

      {!isLoading && !error && (
        <div className="mx-auto mt-5 grid w-full max-w-6xl animate-fade-in grid-cols-2 items-stretch justify-center gap-3 px-4 pb-28 sm:grid-cols-3 sm:gap-4 sm:px-6 sm:pb-20 lg:grid-cols-4 lg:gap-6 lg:px-8 lg:pb-16">
          {filteredPlants.map((plant) => (
            <article
              key={plant.id}
              className="relative flex min-w-0 flex-col overflow-hidden rounded-2xl bg-[linear-gradient(to_top,#F2EBE3_0%,#F2EBE3_28%,#D8CAB8_100%)] shadow-sm transition duration-300 ease-in-out hover:shadow-md">
              {!isProductAvailable(plant) && (
                <>
                  <NoStock
                    className="absolute top-0 right-0 z-10 h-20 w-20 drop-shadow-md"
                    aria-hidden="true"
                  />
                  <span className="absolute top-5.5 -right-2 z-10 w-20 flex items-center justify-center text-white font-outfit font-normal text-xs rotate-45 ">
                    SIN STOCK
                  </span>
                </>
              )}
              <Link
                to={isProductAvailable(plant) ? `/detalle/${plant.id}` : "#"}
                aria-disabled={!isProductAvailable(plant)}
                tabIndex={isProductAvailable(plant) ? undefined : -1}
                onClick={(event) => {
                  if (!isProductAvailable(plant)) event.preventDefault();
                }}
                className="flex h-full flex-col rounded-2xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest">
                <div
                  className={`flex w-full items-center justify-center ${compactMobileCards ? "aspect-[1.2] p-2" : "aspect-[1.05] p-4"} sm:aspect-[1.1] lg:aspect-[1.2] lg:p-4 xl:aspect-[1.1] xl:p-6`}>
                  {plant.image ? (
                    <FadeInImage
                      src={productImageUrl(plant.image)}
                      alt={plant.name}
                      className={`h-full w-full object-contain ${isProductAvailable(plant) ? "" : "opacity-60 grayscale-50"}`}
                    />
                  ) : (
                    <span className="font-Manrope text-sm text-black/60">
                      Sin imagen
                    </span>
                  )}
                </div>
                <div
                  className={`flex flex-1 flex-col xl:justify-end ${compactMobileCards ? "gap-1 pb-2 sm:pb-3 lg:gap-2 lg:pb-4 xl:gap-3 xl:pb-5" : "gap-2 pb-4 lg:pb-4 xl:gap-3 xl:pb-5"}`}>
                  {isProductAvailable(plant) &&
                    (plant.offer ? (
                      <OfferBadge quantity={plant.offer.quantity} price={plant.offer.price} />
                    ) : plant.combo && plant.discount === 0 ? (
                      <ComboBadge />
                    ) : (
                      plant.labels &&
                      plant.labels.length > 0 && (
                        <LabelBadge label={plant.label} desktopScale />
                      )
                    ))}
                  <div
                    className={`flex flex-col ${compactMobileCards ? "gap-1 px-2 sm:px-3 lg:gap-2 lg:px-4 xl:gap-3 xl:px-5" : "gap-2 px-3 sm:px-4 lg:px-4 xl:gap-3 xl:px-5"}`}>
                    <span
                      className={`font-Outfit leading-tight text-primary-darkest sm:text-lg ${compactMobileCards ? "text-sm" : "text-base"}`}>
                      {[plant.family, plant.name].filter(Boolean).join(" ")}
                    </span>
                    <div
                      className={`flex flex-wrap items-center gap-2 ${showQuickAdd ? "lg:pr-12" : ""}`}>
                      <span
                        className={`font-Manrope text-primary-darkest sm:text-2xl lg:text-xl ${compactMobileCards ? "text-lg" : "text-xl"}`}>
                        $
                        {calcPrice(plant.price, plant.discount).toLocaleString(
                          "es-AR",
                        )}
                      </span>
                      <DiscountBadge
                        discount={plant.discount}
                        size="mini"
                        desktopScale
                      />
                    </div>
                  </div>
                </div>
              </Link>
              {showQuickAdd && isProductAvailable(plant) && (
                <button
                  type="button"
                  aria-label={`Agregar ${plant.family ?? ""} ${plant.name} al carrito`.trim()}
                  onClick={() => {
                    if (addItem(plant.id, 1, maxPerOrder(plant.stock))) {
                      toast.success(`${shortName(plant.name)} se agregó al carrito`);
                    } else {
                      toast.info(`Ya tenés el máximo de ${shortName(plant.name)} en el carrito`);
                    }
                  }}
                  className="absolute cursor-pointer bottom-3 right-3 hidden h-9 w-9 items-center justify-center rounded-full bg-primary-dark text-white shadow-md transition hover:bg-primary-darkest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest lg:bottom-3 lg:right-3 lg:flex lg:h-10 lg:w-10 xl:bottom-4 xl:right-4 xl:h-10 xl:w-10">
                  <Cart aria-hidden="true" className="hidden size-4 lg:block" />
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
