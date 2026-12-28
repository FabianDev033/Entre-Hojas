import axios from "axios";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { productImageUrl } from "../../utils/productImage";
import { Arrow2, Cart as CartIcon, Checked, Plant, Trash } from "../../assets/icons";
import { ComboCollage, DiscountBadge } from "../../Components/common";
import BulkOrderNotice from "../../Components/checkout/BulkOrderNotice";
import { useCart } from "../../contexts/CartContext";
import type { CartStorageItem } from "../../utils/cart";
import { isProductAvailable } from "../../utils/productAvailability";
import { API_BASE_URL } from "../../utils/apiBaseUrl";
import { priceWithOffer, storeMoney, type StoreOffer } from "../../utils/quantityOffer";
import { exceedsOrderLimits } from "../../utils/orderLimits";
import { comboContents, comboSavings, plantName, type ComboDetail } from "../../utils/combos";

interface PlantImage {
  id: number;
  url: string;
  tipo: string;
}

interface CartPlant {
  id: number;
  nombre: string;
  familia: string | null;
  precio: number;
  discount: number;
  stock: number;
  habilitado: boolean;
  imagenes: PlantImage[];
  /** Oferta por cantidad disponible hoy, si tiene. */
  oferta?: StoreOffer | null;
}

interface CartProduct extends CartStorageItem {
  plant: CartPlant;
}

interface CartCombo {
  combo: ComboDetail;
  quantity: number;
}

/** Se puede comprar si hay stock para la cantidad pedida. */
const isLineAvailable = ({ plant, quantity }: CartProduct) => isProductAvailable(plant) && plant.stock >= quantity;

/** Se puede comprar si alcanzan los combos disponibles para la cantidad pedida. */
const isComboAvailable = ({ combo, quantity }: CartCombo) => combo.disponibles >= quantity && combo.disponibles > 0;


function formatMoney(value: number) {
  return `$ ${Math.round(value).toLocaleString("es-AR")}`;
}

function discountedPrice(price: number, discount: number) {
  return price * (1 - Math.max(0, discount) / 100);
}

/** Total de la línea con el % y la oferta por cantidad (el servidor cobra lo mismo). */
function linePricing(plant: CartPlant, quantity: number) {
  return priceWithOffer(discountedPrice(plant.precio, plant.discount), quantity, plant.oferta);
}

function SelectionBox({ selected }: { selected: boolean }) {
  return selected ? (
    <Checked className="h-6 w-6 shrink-0" aria-hidden="true" />
  ) : (
    <span
      className="inline-flex h-6 w-6 shrink-0 rounded-md border border-black/40"
      aria-hidden="true"
    />
  );
}

export default function Cart() {
  const navigate = useNavigate();
  const { cart, removeItem, setQuantity, combos, removeCombo, setComboQuantity } = useCart();
  const [cartCombos, setCartCombos] = useState<CartCombo[]>([]);
  const [selectedComboIds, setSelectedComboIds] = useState<Set<number>>(new Set());
  const [isLoadingCombos, setIsLoadingCombos] = useState(true);
  const loadedComboIds = useRef<Set<number>>(new Set());
  const [cartProducts, setCartProducts] = useState<CartProduct[]>([]);
  const [selectedProductIds, setSelectedProductIds] = useState<Set<number>>(
    new Set(),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loadedProductIds = useRef<Set<number>>(new Set());

  useEffect(() => {
    const controller = new AbortController();

    const loadCart = async () => {
      if (cart.length === 0) {
        setCartProducts([]);
        setSelectedProductIds(new Set());
        loadedProductIds.current = new Set();
        setError(null);
        setIsLoading(false);
        return;
      }

      const responses = await Promise.allSettled(
        cart.map(async (item) => {
          const response = await axios.get<CartPlant>(
            `${API_BASE_URL}/api/plantas/${encodeURIComponent(item.plantId)}`,
            { signal: controller.signal },
          );
          return { ...item, plant: response.data };
        }),
      );

      if (controller.signal.aborted) return;

      // Una planta que ya no existe o se ocultó responde 404: se saca del carrito.
      const gone = cart.filter((_, index) => {
        const response = responses[index];
        return response.status === "rejected" && axios.isAxiosError(response.reason) && response.reason.response?.status === 404;
      });
      if (gone.length) {
        gone.forEach((item) => removeItem(item.plantId));
        return;
      }

      const products = responses
        .filter(
          (response): response is PromiseFulfilledResult<CartProduct> =>
            response.status === "fulfilled",
        )
        .map((response) => response.value);

      setCartProducts(products);
      // Las que aparecen por primera vez entran seleccionadas. El ref se lee y se
      // actualiza fuera del updater: en desarrollo React lo corre dos veces.
      const nextIds = new Set(
        products
          .filter(isLineAvailable)
          .map(({ plant }) => plant.id),
      );
      const newIds = [...nextIds].filter((id) => !loadedProductIds.current.has(id));
      loadedProductIds.current = nextIds;
      setSelectedProductIds((current) => new Set([...[...current].filter((id) => nextIds.has(id)), ...newIds]));
      setError(
        products.length === 0
          ? "No pudimos cargar los productos de tu carrito."
          : null,
      );
      setIsLoading(false);
    };

    void loadCart();

    return () => {
      controller.abort();
    };
  }, [cart, removeItem]);

  // Los combos se cargan aparte: cada uno con su ficha, para saber precio y disponibles de hoy.
  useEffect(() => {
    const controller = new AbortController();

    const loadCombos = async () => {
      if (combos.length === 0) {
        setCartCombos([]);
        setSelectedComboIds(new Set());
        loadedComboIds.current = new Set();
        setIsLoadingCombos(false);
        return;
      }

      const responses = await Promise.allSettled(
        combos.map(async (item) => {
          const { data } = await axios.get<ComboDetail>(
            `${API_BASE_URL}/api/combos/${encodeURIComponent(item.comboId)}`,
            { signal: controller.signal },
          );
          return { combo: data, quantity: item.quantity };
        }),
      );
      if (controller.signal.aborted) return;

      // Un combo borrado, oculto o vencido responde 404: se saca del carrito.
      const gone = combos.filter((_, index) => {
        const response = responses[index];
        return response.status === "rejected" && axios.isAxiosError(response.reason) && response.reason.response?.status === 404;
      });
      if (gone.length) {
        gone.forEach((item) => removeCombo(item.comboId));
        return;
      }

      const loaded = responses
        .filter((response): response is PromiseFulfilledResult<CartCombo> => response.status === "fulfilled")
        .map((response) => response.value);
      setCartCombos(loaded);
      const nextIds = new Set(loaded.filter(isComboAvailable).map(({ combo }) => combo.id));
      const newIds = [...nextIds].filter((id) => !loadedComboIds.current.has(id));
      loadedComboIds.current = nextIds;
      setSelectedComboIds((current) => new Set([...[...current].filter((id) => nextIds.has(id)), ...newIds]));
      setIsLoadingCombos(false);
    };

    void loadCombos();
    return () => controller.abort();
  }, [combos, removeCombo]);

  const groupedProducts = useMemo(() => {
    const groups = new Map<string, CartProduct[]>();

    cartProducts.forEach((product) => {
      const family = product.plant.familia?.trim() || "Otros productos";
      groups.set(family, [...(groups.get(family) ?? []), product]);
    });

    return Array.from(groups, ([family, products]) => ({ family, products }));
  }, [cartProducts]);

  const availableProducts = cartProducts.filter(isLineAvailable);
  const selectedProducts = availableProducts.filter(({ plant }) =>
    selectedProductIds.has(plant.id),
  );
  const availableCombos = cartCombos.filter(isComboAvailable);
  const selectedCombos = availableCombos.filter(({ combo }) => selectedComboIds.has(combo.id));
  const totalUnits =
    selectedProducts.reduce((total, product) => total + product.quantity, 0) +
    selectedCombos.reduce((total, line) => total + line.quantity, 0);
  // Tachado: plantas a precio de lista y combos a lo que saldrían sus plantas sueltas.
  const originalTotal =
    selectedProducts.reduce((total, { plant, quantity }) => total + plant.precio * quantity, 0) +
    selectedCombos.reduce((total, { combo, quantity }) => total + Math.max(combo.precio, combo.precioSuelto) * quantity, 0);
  const total =
    selectedProducts.reduce((sum, { plant, quantity }) => sum + linePricing(plant, quantity).total, 0) +
    selectedCombos.reduce((sum, { combo, quantity }) => sum + combo.precio * quantity, 0);
  const plantLines = selectedProducts.map(({ plant, quantity }) => ({
    plantId: plant.id,
    name: plantName(plant),
    quantity,
  }));
  const comboLines = selectedCombos.map(({ combo, quantity }) => ({ name: combo.nombre, quantity, plants: combo.plantas }));
  const isBulkOrder = exceedsOrderLimits(plantLines, comboLines);
  const hasSelectable = availableProducts.length + availableCombos.length > 0;
  const allSelected =
    hasSelectable &&
    availableProducts.every(({ plant }) => selectedProductIds.has(plant.id)) &&
    availableCombos.every(({ combo }) => selectedComboIds.has(combo.id));

  const toggleProduct = (plantId: number) => {
    if (!availableProducts.some(({ plant }) => plant.id === plantId)) return;
    setSelectedProductIds((current) => {
      const next = new Set(current);
      if (next.has(plantId)) next.delete(plantId);
      else next.add(plantId);
      return next;
    });
  };

  const toggleAll = () => {
    setSelectedProductIds(
      allSelected
        ? new Set()
        : new Set(availableProducts.map(({ plant }) => plant.id)),
    );
    setSelectedComboIds(allSelected ? new Set() : new Set(availableCombos.map(({ combo }) => combo.id)));
  };

  const toggleCombo = (comboId: number) => {
    if (!availableCombos.some(({ combo }) => combo.id === comboId)) return;
    setSelectedComboIds((current) => {
      const next = new Set(current);
      if (next.has(comboId)) next.delete(comboId);
      else next.add(comboId);
      return next;
    });
  };

  const updateComboQuantity = (comboId: number, quantity: number) => {
    setCartCombos((current) => current.map((line) => (line.combo.id === comboId ? { ...line, quantity } : line)));
    setComboQuantity(comboId, quantity);
  };

  const deleteCombo = (comboId: number) => {
    setCartCombos((current) => current.filter(({ combo }) => combo.id !== comboId));
    setSelectedComboIds((current) => {
      const next = new Set(current);
      next.delete(comboId);
      return next;
    });
    removeCombo(comboId);
  };

  const toggleFamily = (products: CartProduct[]) => {
    products = products.filter(isLineAvailable);
    const familyIsSelected = products.every(({ plant }) =>
      selectedProductIds.has(plant.id),
    );

    setSelectedProductIds((current) => {
      const next = new Set(current);
      products.forEach(({ plant }) => {
        if (familyIsSelected) next.delete(plant.id);
        else next.add(plant.id);
      });
      return next;
    });
  };

  const updateQuantity = (plantId: number, quantity: number) => {
    setCartProducts((current) =>
      current.map((product) =>
        product.plant.id === plantId ? { ...product, quantity } : product,
      ),
    );
    setQuantity(plantId, quantity);
  };

  const removeProduct = (plantId: number) => {
    setCartProducts((current) =>
      current.filter(({ plant }) => plant.id !== plantId),
    );
    setSelectedProductIds((current) => {
      const next = new Set(current);
      next.delete(plantId);
      return next;
    });
    removeItem(plantId);
  };

  const isLoadingAll = isLoading || isLoadingCombos;
  const hasLines = cartProducts.length + cartCombos.length > 0;
  const isEmpty = !isLoadingAll && !error && !hasLines;

  return (
    <main className="min-h-svh bg-bg-light pb-40 lg:bg-transparent font-Outfit text-black lg:mx-auto lg:grid lg:min-h-0 lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8 lg:px-8 lg:pb-16 lg:pt-8">
      <section className={isEmpty ? "lg:col-span-2" : undefined}>
        <h1 className="mb-4 hidden font-Outfit text-3xl text-primary-darkest lg:block">
          Carrito
        </h1>
        {!isLoadingAll && !error && hasLines && (
          <button
            type="button"
            onClick={toggleAll}
            disabled={!hasSelectable}
            className="flex h-10 w-full items-center gap-2 bg-primary/40 px-4 text-left lg:rounded-lg font-Outfit font-light text-sm text-black"
            aria-pressed={allSelected}>
            <SelectionBox selected={allSelected} />
            Todos los productos
          </button>
        )}

        {isLoadingAll && <p className="px-2 py-8">Cargando carrito...</p>}
        {error && <p className="px-2 py-8 text-cancel">{error}</p>}

        {isEmpty && (
          <EmptyCart onBrowse={() => navigate("/")} onCategories={() => navigate("/categories")} />
        )}

        {!isLoadingAll && cartCombos.length > 0 && (
          <section className="mx-auto mt-0 w-full max-w-3xl border-b border-black/20 px-0 lg:max-w-none">
            <h2 className="flex h-10 items-center px-4 font-Outfit text-xl text-primary-darkest">Combos</h2>
            {cartCombos.map((line) => (
              <CartComboLine
                key={line.combo.id}
                line={line}
                selected={selectedComboIds.has(line.combo.id)}
                onToggle={() => toggleCombo(line.combo.id)}
                onQuantity={(quantity) => updateComboQuantity(line.combo.id, quantity)}
                onRemove={() => deleteCombo(line.combo.id)}
              />
            ))}
          </section>
        )}

        {groupedProducts.map(({ family, products }) => {
          const availableFamilyProducts = products.filter(isLineAvailable);
          const familyIsSelected =
            availableFamilyProducts.length > 0 &&
            availableFamilyProducts.every(({ plant }) =>
              selectedProductIds.has(plant.id),
            );
          return (
            <section
              key={family}
              className="mx-auto w-full max-w-3xl border-b border-black/20 bg-transparent mt-0 px-0 lg:max-w-none">
              <button
                type="button"
                onClick={() => toggleFamily(products)}
                disabled={availableFamilyProducts.length === 0}
                className="flex h-10 w-full items-center gap-2 px-4 text-left font-Outfit text-primary-darkest text-xl"
                aria-pressed={familyIsSelected}>
                {/*<SelectionBox selected={familyIsSelected} />*/}
                {family}
              </button>

              {products.map(({ plant, quantity }) => {
                // Igual que la tarjeta: la miniatura si tiene, si no la primera foto.
                const cardImage =
                  plant.imagenes.find(({ tipo }) => tipo === "icon") ??
                  plant.imagenes[0];
                const image = cardImage
                  ? productImageUrl(cardImage.url)
                  : undefined;
                const pricing = linePricing(plant, quantity);
                const available = isLineAvailable({ plant, plantId: plant.id, quantity });
                const offer = plant.oferta;
                const quantityOptions = Array.from(
                  {
                    length: Math.max(
                      quantity,
                      1,
                      Math.min(plant.stock || 1, 20),
                    ),
                  },
                  (_, index) => index + 1,
                );

                return (
                  <article
                    key={plant.id}
                    className="grid grid-cols-[24px_1fr] justify-center items-center gap-3 px-3 py-4">
                    <button
                      type="button"
                      className="h-8 w-8 "
                      disabled={!available}
                      onClick={() => toggleProduct(plant.id)}
                      aria-label={`Seleccionar ${plant.nombre}`}
                      aria-pressed={selectedProductIds.has(plant.id)}>
                      <SelectionBox
                        selected={selectedProductIds.has(plant.id)}
                      />
                    </button>

                    <div className="grid grid-cols-[minmax(96px,0.8fr)_minmax(0,1.35fr)] gap-2 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-4">
                      {image ? (
                        <img
                          src={image}
                          alt={plant.nombre}
                          className="h-full w-full rounded-sm bg-bg-darker/50 object-cover "
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center rounded-sm bg-bg-darker/50 px-3 text-center text-sm text-black/60">
                          Sin imagen
                        </div>
                      )}

                      <div className="flex min-w-0 flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-Outfit font-base text-black text-lg  leading-tight">
                            {plant.nombre}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeProduct(plant.id)}
                            className="p-1"
                            aria-label={`Quitar ${plant.nombre} del carrito`}>
                            <Trash className="h-4 w-4" />
                          </button>
                        </div>

                        {!isProductAvailable(plant) && (
                          <span className="mt-2 font-Manrope text-xs text-cancel">
                            Sin stock · No disponible para comprar
                          </span>
                        )}
                        {isProductAvailable(plant) && !available && (
                          <span className="mt-2 font-Manrope text-xs text-cancel">
                            {plant.stock === 1 ? "Solo queda 1" : `Solo quedan ${plant.stock}`}: bajá la cantidad para
                            comprarla
                          </span>
                        )}
                        {available && offer && (
                          pricing.packs > 0 ? (
                            <span className="mt-2 font-Manrope text-xs text-alt-dark">
                              Oferta {offer.cantidad} x {storeMoney.format(offer.precio)} aplicada · ahorrás{" "}
                              {storeMoney.format(pricing.discount)}
                            </span>
                          ) : (
                            quantity < offer.cantidad &&
                            plant.stock >= offer.cantidad && (
                              <button
                                type="button"
                                onClick={() => updateQuantity(plant.id, offer.cantidad)}
                                className="mt-2 w-fit cursor-pointer text-left font-Manrope text-xs text-alt-dark underline">
                                Sumá {offer.cantidad - quantity} más y pagás {offer.cantidad} x{" "}
                                {storeMoney.format(offer.precio)}
                              </button>
                            )
                          )
                        )}
                        <div className="flex flex-wrap items-end justify-between gap-x-2 gap-y-2 pt-5">
                          <label className="relative">
                            <span className="sr-only">
                              Cantidad de {plant.nombre}
                            </span>
                            <select
                              value={quantity}
                              disabled={!isProductAvailable(plant)}
                              onChange={(event) =>
                                updateQuantity(
                                  plant.id,
                                  Number(event.target.value),
                                )
                              }
                              className="h-8 min-w-15 appearance-none rounded-xl border border-black/20 bg-bg px-3 pr-5 text-xs outline-none cursor-pointer">
                              {quantityOptions.map((option) => (
                                <option key={option} value={option}>
                                  {option} u.
                                </option>
                              ))}
                            </select>
                            <Arrow2 className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-secondary rotate-90" />
                          </label>

                          <div className="ml-auto flex flex-col items-end gap-0 whitespace-nowrap">
                            {(plant.discount > 0 || pricing.discount > 0) && (
                              <div className="flex items-center gap-2">
                                {/* En celu el badge va arriba, junto al precio tachado, para que el total entre al lado del selector. */}
                                <span className="sm:hidden">
                                  <DiscountBadge
                                    discount={plant.discount}
                                    size={"mini"}
                                  />
                                </span>
                                <span className="text-sm text-black/50 line-through">
                                  {formatMoney(plant.precio * quantity)}
                                </span>
                              </div>
                            )}
                            <div className="flex gap-3 w-full justify-end">
                              <span className="hidden sm:flex">
                                <DiscountBadge
                                  discount={plant.discount}
                                  size={"mini"}
                                />
                              </span>
                              <span className="font-Outfit font-base text-black text-xl">
                                {formatMoney(pricing.total)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          );
        })}
      </section>

      {!isEmpty && (
      <aside className="font-Manrope fixed inset-x-0 bottom-0 z-20 border-t border-black/15 rounded-3xl bg-bg-light px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-8px_20px_rgba(0,0,0,0.13)] md:inset-x-auto md:bottom-4 md:pb-4 md:left-1/2 md:w-[calc(100%-3rem)] md:max-w-3xl md:-translate-x-1/2 md:border lg:sticky lg:top-8 lg:left-auto lg:bottom-auto lg:w-auto lg:max-w-none lg:translate-x-0 lg:rounded-2xl lg:p-6 lg:shadow-sm">
        <h2 className="mb-4 hidden font-Outfit text-xl text-primary-darkest lg:block">
          Resumen
        </h2>
        <div className="w-full absolute left-0 top-0 flex justify-center items-center h-5 lg:hidden">
          <div className="rounded-full px-5 h-1 z-20 bg-bg-darker"></div>
        </div>
        <div className="mx-auto max-w-3xl">
          <div className="mb-5 flex justify-between font-light text-sm">
            <span>Productos ({totalUnits})</span>
            <div className="flex gap-4">
              {originalTotal > total && (
                <span className="text-black/45 line-through">
                  {formatMoney(originalTotal)}
                </span>
              )}
              <span>{formatMoney(total)}</span>
            </div>
          </div>
          <div className="mb-5 flex items-end justify-between font-medium text-xl">
            <span>TOTAL</span>
            <span>{formatMoney(total)}</span>
          </div>
          {isBulkOrder ? (
            <BulkOrderNotice lines={[...plantLines, ...comboLines]} />
          ) : (
            <button
              type="button"
              onClick={() =>
                navigate("/checkout", {
                  state: {
                    items: selectedProducts.map(({ plant, quantity }) => ({
                      plantId: plant.id,
                      quantity,
                    })),
                    combos: selectedCombos.map(({ combo, quantity }) => ({ comboId: combo.id, quantity })),
                  },
                })
              }
              disabled={selectedProducts.length + selectedCombos.length === 0}
              className="h-10 w-full rounded-md bg-primary-dark/80 font-Outfit font-normal text-xl text-bg-light shadow-md disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer">
              Continuar
            </button>
          )}
        </div>
      </aside>
      )}
    </main>
  );
}

/** Línea de un combo: precio fijo, con lo que saldrían sus plantas sueltas tachado. */
function CartComboLine({
  line: { combo, quantity },
  selected,
  onToggle,
  onQuantity,
  onRemove,
}: {
  line: CartCombo;
  selected: boolean;
  onToggle: () => void;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
}) {
  const available = isComboAvailable({ combo, quantity });
  const options = Array.from(
    { length: Math.max(quantity, 1, Math.min(combo.disponibles || 1, 20)) },
    (_, index) => index + 1,
  );
  const savings = comboSavings(combo) * quantity;

  return (
    <article className="grid grid-cols-[24px_1fr] items-center justify-center gap-3 px-3 py-4">
      <button
        type="button"
        className="h-8 w-8"
        disabled={!available}
        onClick={onToggle}
        aria-label={`Seleccionar ${combo.nombre}`}
        aria-pressed={selected}>
        <SelectionBox selected={selected} />
      </button>

      <div className="grid grid-cols-[minmax(96px,0.8fr)_minmax(0,1.35fr)] gap-2 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-4">
        <div className={`relative aspect-square overflow-hidden rounded-sm ${combo.disponibles === 0 ? "opacity-60 grayscale-50" : ""}`}>
          <ComboCollage name={combo.nombre} cover={combo.portada} plants={combo.plantas} />
        </div>

        <div className="flex min-w-0 flex-col">
          <div className="flex items-start justify-between gap-2">
            <span className="text-lg leading-tight text-black">{combo.nombre}</span>
            <button type="button" onClick={onRemove} className="p-1" aria-label={`Quitar ${combo.nombre} del carrito`}>
              <Trash className="h-4 w-4" />
            </button>
          </div>
          <span className="mt-1 font-Manrope text-xs text-black/60">{comboContents(combo.plantas)}</span>

          {combo.disponibles === 0 ? (
            <span className="mt-2 font-Manrope text-xs text-cancel">Sin stock · No disponible para comprar</span>
          ) : (
            !available && (
              <span className="mt-2 font-Manrope text-xs text-cancel">
                Solo quedan {combo.disponibles}: bajá la cantidad para comprarlo
              </span>
            )
          )}
          {available && savings > 0 && (
            <span className="mt-2 font-Manrope text-xs text-alt-dark">
              Ahorrás {storeMoney.format(savings)} frente a las plantas sueltas
            </span>
          )}

          <div className="flex flex-wrap items-end justify-between gap-x-2 gap-y-2 pt-5">
            <label className="relative">
              <span className="sr-only">Cantidad de {combo.nombre}</span>
              <select
                value={quantity}
                disabled={combo.disponibles === 0}
                onChange={(event) => onQuantity(Number(event.target.value))}
                className="h-8 min-w-15 cursor-pointer appearance-none rounded-xl border border-black/20 bg-bg px-3 pr-5 text-xs outline-none">
                {options.map((option) => (
                  <option key={option} value={option}>
                    {option} u.
                  </option>
                ))}
              </select>
              <Arrow2 className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 rotate-90 text-secondary" />
            </label>
            <div className="ml-auto flex flex-col items-end whitespace-nowrap">
              {savings > 0 && (
                <span className="text-sm text-black/50 line-through">{formatMoney(combo.precioSuelto * quantity)}</span>
              )}
              <span className="text-xl text-black">{formatMoney(combo.precio * quantity)}</span>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Estado vacío: una maceta con el carrito al costado y dos caminos para volver a la tienda. */
function EmptyCart({
  onBrowse,
  onCategories,
}: {
  onBrowse: () => void;
  onCategories: () => void;
}) {
  return (
    <div className="mx-auto mt-8 flex max-w-md animate-fade-in flex-col items-center gap-4 px-6 py-12 text-center lg:mt-4 lg:max-w-lg lg:rounded-2xl lg:bg-bg-light lg:px-12 lg:py-16 lg:shadow-sm">
      <div className="relative mb-2 flex size-32 items-center justify-center rounded-full bg-primary/40">
        <Plant aria-hidden="true" className="size-16 text-primary-darkest" />
        <span className="absolute -right-1 bottom-1 flex size-12 items-center justify-center rounded-full bg-bg-light text-primary-darkest shadow-md">
          <CartIcon aria-hidden="true" className="size-6" />
        </span>
      </div>
      <h2 className="font-Outfit text-2xl text-primary-darkest">
        Tu carrito está vacío
      </h2>
      <p className="max-w-xs font-Manrope text-sm text-black/70">
        Todavía no sumaste ninguna planta. Date una vuelta por el vivero y
        elegí la que va con tu casa.
      </p>
      <div className="mt-2 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
        <button
          type="button"
          onClick={onBrowse}
          className="h-12 cursor-pointer rounded-md bg-primary-dark px-8 font-Outfit text-lg text-bg-light shadow-md transition hover:bg-primary-darkest">
          Ver plantas
        </button>
        <button
          type="button"
          onClick={onCategories}
          className="h-12 cursor-pointer rounded-md border border-primary-dark px-8 font-Outfit text-lg text-primary-darkest transition hover:bg-primary/20">
          Ver categorías
        </button>
      </div>
    </div>
  );
}
