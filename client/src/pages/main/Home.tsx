import { useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { PotusIcon, PromoIcon } from "../../assets/images";
import { Arrow2, LeafCategory, Plant, Truck } from "../../assets/icons";
import { LeafGradientBackground, Skeleton } from "../../Components/common";
import { ProductList } from "../../Components/mainLayout";
import ComboRow from "../../Components/mainLayout/ComboRow";
import HeroCarousel from "../../Components/mainLayout/HeroCarousel";
import { useCombos } from "../../hooks/useCombos";
import { usePlantFamilies } from "../../hooks/usePlantFamilies";
import { familyImage } from "../../utils/familyIcon";
import { useFeaturedOffer } from "../../hooks/useFeaturedOffer";

type HomeCategory = { name: string; family: string; image?: string };

const features = [
  { name: "San Luis y Villa Mercedes", icon: Truck },
  { name: "Cultivadas localmente", icon: Plant },
];

function listTitle(family: string) {
  if (family === "AllPlants") return "Todas las plantas";
  return family;
}

export default function Home() {
  // La categoría elegida va en la entrada del historial: al volver de una planta sigue puesta.
  const location = useLocation();
  const navigate = useNavigate();
  const selectedFamily = (location.state as { family?: string } | null)?.family ?? "AllPlants";
  const setSelectedFamily = (family: string) => navigate("/", { replace: true, state: { family } });
  const categoriesRef = useRef<HTMLDivElement>(null);
  const { families } = usePlantFamilies();
  // El hero turna la oferta y los combos que Pedro marcó como destacados en el panel.
  const featured = useFeaturedOffer();
  const featuredCombos = useCombos(true);
  const combos = useCombos();
  // Ofertas y Todas son fijas; el resto sale de las familias cargadas en la base.
  const categories: HomeCategory[] = [
    { name: "Ofertas", family: "Ofertas", image: PromoIcon },
    ...(families ?? []).map(({ name, image }) => ({ name, family: name, image: familyImage(name, image) })),
  ];
  const desktopCategories: HomeCategory[] = [
    { name: "Todas", family: "AllPlants", image: PotusIcon },
    ...categories,
  ];
  const mobileCategories: HomeCategory[] = [{ name: "Todo", family: "AllPlants" }, ...categories];

  const scrollCategories = (direction: 1 | -1) => {
    const row = categoriesRef.current;
    if (!row) return;
    row.scrollBy({ left: direction * row.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <div className="w-full text-primary-darkest">
      <div className="relative isolate w-full">
        <LeafGradientBackground />

        <section
          aria-label="Información de la tienda"
          className="relative z-10 mx-auto w-full px-3 pt-2 sm:px-6 lg:max-w-6xl lg:px-8 lg:pt-2">
          <ul className="grid w-full grid-cols-2 gap-2 sm:gap-4 lg:flex lg:w-fit lg:gap-6 lg:rounded-xl lg:border lg:border-primary-darkest/50 lg:px-4 lg:py-2">
            {features.map((feature) => (
              <li
                key={feature.name}
                className="flex min-h-10 items-center gap-2 rounded-lg border border-primary-darkest/50 px-2 py-2 sm:gap-3 sm:px-4 lg:min-h-0 lg:border-0 lg:p-0">
                <feature.icon className="h-5 w-5 shrink-0 text-primary-darkest sm:h-6 sm:w-6 lg:h-5 lg:w-5" />
                <span className="font-Manrope text-xs leading-4 sm:text-sm lg:whitespace-nowrap">
                  {feature.name}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <HeroCarousel offer={featured} combos={featuredCombos} />

        <section className="relative z-10 mx-auto w-full pb-4 pt-2 lg:max-w-6xl lg:px-8 lg:pb-4 lg:pt-8">
          <div className="mb-4 hidden items-center justify-between gap-4 px-6 md:flex lg:px-0">
            <h2 className="font-Outfit text-2xl font-medium">
              Explora por categoría
            </h2>
            <div className="hidden gap-2 lg:flex">
              {([-1, 1] as const).map((direction) => (
                <button
                  key={direction}
                  type="button"
                  aria-label={direction === -1 ? "Ver categorías anteriores" : "Ver más categorías"}
                  onClick={() => scrollCategories(direction)}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-bg shadow-sm transition hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest">
                  <Arrow2
                    aria-hidden="true"
                    className={`h-3 w-3 ${direction === -1 ? "rotate-180" : ""}`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="scrollbar-none flex gap-2 overflow-x-auto px-4 pb-2 sm:px-6 md:hidden">
            {mobileCategories.map((category) => (
              <button
                type="button"
                key={category.family}
                aria-pressed={selectedFamily === category.family}
                onClick={() => setSelectedFamily(category.family)}
                className={`shrink-0 cursor-pointer rounded-full border border-black/10 px-5 py-2 font-Outfit text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest ${selectedFamily === category.family ? "bg-primary" : "bg-bg-light"}`}>
                {category.name}
              </button>
            ))}
            {families === null &&
              ["w-16", "w-24", "w-20"].map((width) => (
                <Skeleton key={width} className={`h-9 shrink-0 rounded-full ${width}`} />
              ))}
          </div>

          <div
            ref={categoriesRef}
            className="scrollbar-none hidden snap-x scroll-px-6 gap-4 overflow-x-auto px-6 pb-4 pt-1 md:flex lg:scroll-px-0 lg:gap-6 lg:px-0">
            {desktopCategories.map((category) => (
              <button
                type="button"
                key={category.family}
                aria-pressed={selectedFamily === category.family}
                onClick={() => setSelectedFamily(category.family)}
                className={`flex h-14 w-40 shrink-0 cursor-pointer snap-start items-center justify-between gap-2 rounded-xl pl-4 pr-3 text-left shadow-sm transition hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest ${selectedFamily === category.family ? "bg-primary" : "bg-bg"}`}>
                <span className="truncate font-Outfit text-base">
                  {category.name}
                </span>
                {category.image ? (
                  <img
                    src={category.image}
                    alt=""
                    aria-hidden="true"
                    className="h-10 w-10 shrink-0 object-contain"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/40">
                    <LeafCategory className="h-6 w-6 text-primary-dark" />
                  </span>
                )}
              </button>
            ))}
            {families === null &&
              [0, 1, 2].map((index) => <Skeleton key={index} className="h-14 w-40 shrink-0 rounded-xl" />)}
          </div>
        </section>
      </div>

      <section className="w-full bg-bg-light">
        <ComboRow combos={combos} />
        <h2 className="mx-auto hidden w-full max-w-6xl px-8 pt-4 font-Outfit text-2xl font-medium text-primary-darkest lg:block">
          {listTitle(selectedFamily)}
        </h2>
        <ProductList
          family={selectedFamily}
          showTitle={false}
          showQuickAdd
          compactMobileCards
        />
      </section>
    </div>
  );
}
