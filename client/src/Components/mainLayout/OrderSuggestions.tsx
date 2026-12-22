import axios from "axios";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LeafCategory } from "../../assets/icons";
import { ComboCollage } from "../common";
import { API_BASE_URL } from "../../utils/apiBaseUrl";
import type { ComboCard } from "../../utils/combos";
import { familyIcon } from "../../utils/familyIcon";
import { productImageUrl } from "../../utils/productImage";
import { isProductAvailable } from "../../utils/productAvailability";
import { discountedUnit, storeMoney } from "../../utils/quantityOffer";
import type { Plant } from "./ProductList";

const MAX_SUGGESTIONS = 4;

type Suggestion =
  | { kind: "combo"; combo: ComboCard }
  | { kind: "plant"; plant: Plant };

const isOnSale = (plant: Plant) => Boolean(plant.offer) || plant.discount > 0;
const isBestSeller = (plant: Plant) => (plant.labels ?? [plant.label]).includes("top");

/**
 * Mini catálogo al final de la orden: primero un combo, después plantas en
 * oferta y las más vendidas. Deja afuera lo que ya se pidió y lo que no tiene stock.
 */
function pickSuggestions(combos: ComboCard[], plants: Plant[], plantIds: number[], comboIds: number[]): Suggestion[] {
  const freshCombos = combos.filter((combo) => combo.disponibles > 0 && !comboIds.includes(combo.id));
  const freshPlants = plants.filter((plant) => isProductAvailable(plant) && !plantIds.includes(plant.id));
  const picked: Suggestion[] = freshCombos.slice(0, 1).map((combo) => ({ kind: "combo", combo }));
  const seen = new Set<number>();
  for (const plant of [...freshPlants.filter(isOnSale), ...freshPlants.filter(isBestSeller)]) {
    if (picked.length >= MAX_SUGGESTIONS) break;
    if (seen.has(plant.id)) continue;
    seen.add(plant.id);
    picked.push({ kind: "plant", plant });
  }
  // Si hay pocas ofertas y destacadas, completa con más combos.
  for (const combo of freshCombos.slice(1)) {
    if (picked.length >= MAX_SUGGESTIONS) break;
    picked.push({ kind: "combo", combo });
  }
  return picked;
}

export default function OrderSuggestions({ plantIds, comboIds }: { plantIds: number[]; comboIds: number[] }) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const plantKey = plantIds.join(",");
  const comboKey = comboIds.join(",");

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    // Es un extra: si algo falla, la orden se ve igual sin el catálogo.
    void Promise.all([
      axios.get<ComboCard[]>(`${API_BASE_URL}/api/combos`, { signal }).then(({ data }) => data).catch(() => []),
      axios.get<Plant[]>(`${API_BASE_URL}/api/plantas/familia/AllPlants`, { signal }).then(({ data }) => data).catch(() => []),
    ]).then(([combos, plants]) => {
      if (signal.aborted) return;
      setSuggestions(
        pickSuggestions(combos, plants, plantKey.split(",").map(Number), comboKey.split(",").map(Number)),
      );
    });
    return () => controller.abort();
  }, [plantKey, comboKey]);

  if (suggestions.length === 0) return null;

  return (
    <section aria-labelledby="order-suggestions" className="mt-8 w-full max-w-2xl animate-fade-in">
      <h2 id="order-suggestions" className="mb-3 font-Outfit text-lg font-semibold text-primary-darkest">
        Para la próxima
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {suggestions.map((suggestion) => (
          <li key={suggestion.kind === "combo" ? `c${suggestion.combo.id}` : `p${suggestion.plant.id}`}>
            {suggestion.kind === "combo" ? (
              <ComboSuggestion combo={suggestion.combo} />
            ) : (
              <PlantSuggestion plant={suggestion.plant} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

const cardClass =
  "flex h-full flex-col overflow-hidden rounded-2xl bg-[#fff] text-left shadow-sm transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest";

function Ribbon({ children }: { children: string }) {
  return (
    <span className="absolute left-0 top-2 rounded-r-sm bg-alt-dark px-2 py-1 font-Manrope text-xs font-light text-white">
      {children}
    </span>
  );
}

function ComboSuggestion({ combo }: { combo: ComboCard }) {
  return (
    <Link to={`/combo/${combo.id}`} className={cardClass}>
      <span className="relative block h-28">
        <ComboCollage name={combo.nombre} cover={combo.portada} plants={combo.plantas} />
        <Ribbon>COMBO</Ribbon>
      </span>
      <span className="flex flex-1 flex-col gap-1 px-3 pb-3 pt-2">
        <span className="line-clamp-2 font-Manrope text-sm text-primary-darkest">{combo.nombre}</span>
        <span className="mt-auto font-Outfit text-base font-semibold text-primary-darkest">
          {storeMoney.format(combo.precio)}{" "}
          {combo.precioSuelto > combo.precio && (
            <span className="font-Manrope text-xs font-normal text-primary-darkest/50 line-through">
              {storeMoney.format(combo.precioSuelto)}
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}

function PlantSuggestion({ plant }: { plant: Plant }) {
  const image = productImageUrl(plant.image) ?? (plant.family ? familyIcon(plant.family) : undefined);
  const price = discountedUnit(plant.price, plant.discount);
  const ribbon = plant.offer
    ? `${plant.offer.quantity} x ${storeMoney.format(plant.offer.price)}`
    : plant.discount > 0
      ? `${plant.discount}% OFF`
      : isBestSeller(plant)
        ? "Más vendido"
        : null;
  return (
    <Link to={`/detalle/${plant.id}`} className={cardClass}>
      <span className="relative flex h-28 items-center justify-center bg-bg-dark">
        {image ? (
          <img src={image} alt="" className="h-24 object-contain" />
        ) : (
          <LeafCategory aria-hidden="true" className="size-12 text-primary-dark/60" />
        )}
        {ribbon && <Ribbon>{ribbon}</Ribbon>}
      </span>
      <span className="flex flex-1 flex-col gap-1 px-3 pb-3 pt-2">
        <span className="line-clamp-2 font-Manrope text-sm text-primary-darkest">
          {[plant.family, plant.name].filter(Boolean).join(" ")}
        </span>
        <span className="mt-auto font-Outfit text-base font-semibold text-primary-darkest">{storeMoney.format(price)}</span>
      </span>
    </Link>
  );
}
