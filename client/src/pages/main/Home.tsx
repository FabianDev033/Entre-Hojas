import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PotusIcon, PotusPromo10Off, PromoIcon } from "../../assets/images";
import { Arrow2, LeafCategory, Plant, Truck } from "../../assets/icons";
import { LeafGradientBackground, Skeleton } from "../../Components/common";
import { ProductList } from "../../Components/mainLayout";
import { usePlantFamilies } from "../../hooks/usePlantFamilies";
import { familyImage } from "../../utils/familyIcon";
import { useFeaturedOffer } from "../../hooks/useFeaturedOffer";
import { productImageUrl } from "../../utils/productImage";
import { discountedUnit, storeMoney } from "../../utils/quantityOffer";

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
  const [selectedFamily, setSelectedFamily] = useState("AllPlants");
  const navigate = useNavigate();
  const categoriesRef = useRef<HTMLDivElement>(null);
  const { families } = usePlantFamilies();
  // El hero muestra la oferta que Pedro marcó como destacada en el panel.
  const featured = useFeaturedOffer();
  const regularPack = featured
    ? discountedUnit(featured.precio, featured.discount) * featured.oferta.cantidad
    : 0;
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
    <main className="w-full text-primary-darkest">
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

        <section
          aria-label="Promoción destacada"
          className="relative z-10 mx-auto flex h-72 w-full flex-col overflow-hidden sm:h-80 lg:grid lg:h-auto lg:max-w-6xl lg:grid-cols-[1fr_auto] lg:items-center lg:gap-8 lg:overflow-visible lg:px-8 lg:pt-4">
          <div className="relative z-30 flex h-full flex-col gap-4 px-3 pt-4 sm:px-6 sm:pt-6 lg:h-auto lg:gap-6 lg:p-0">
            <h1 className="font-Outfit text-3xl font-semibold leading-8 text-primary-darkest sm:text-4xl sm:leading-10 lg:text-4xl lg:leading-10 xl:text-5xl xl:leading-12">
              {featured ? "¡Oferta" : "Plantas"}
              <span className="block">{featured ? "Para tu hogar!" : "para tu hogar"}</span>
            </h1>
            <p className="max-w-1/2 font-Outfit text-lg font-medium text-primary-darkest sm:text-2xl lg:max-w-none lg:text-xl">
              {featured
                ? `${[featured.familia, featured.nombre].filter(Boolean).join(" ")} x${featured.oferta.cantidad}`
                : "Cultivadas localmente en San Luis"}
            </p>
            <div className="flex flex-col items-start gap-2 sm:gap-4 lg:flex-row lg:items-center lg:gap-8">
              {featured && (
                <div className="flex h-12 items-center gap-2 rounded-2xl border border-primary-darkest/70 bg-bg-light px-4 font-Manrope lg:min-w-56 lg:gap-4 lg:rounded-xl lg:px-4">
                  <span className="text-2xl font-medium leading-none text-primary-darkest">
                    {storeMoney.format(featured.oferta.precio)}
                  </span>
                  <span className="whitespace-nowrap text-sm text-black/60 line-through">
                    {storeMoney.format(regularPack)}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() =>
                  navigate(
                    featured
                      ? `/detalle/${featured.plantId}?cantidad=${featured.oferta.cantidad}`
                      : "/categories/AllPlants",
                  )
                }
                className="flex h-12 cursor-pointer items-center justify-center rounded-2xl border border-primary-darkest/70 bg-primary-dark px-6 font-Manrope text-lg font-light text-bg-light shadow-md transition hover:bg-primary-darkest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest lg:w-48 lg:rounded-xl lg:text-xl">
                {featured ? "Comprar ahora" : "Ver plantas"}
              </button>
            </div>
          </div>
          <img
            src={featured?.imagen ? productImageUrl(featured.imagen) : PotusPromo10Off}
            alt={featured ? `${featured.nombre} incluido en la oferta` : "Potus en maceta"}
            className="absolute bottom-0 -right-2 z-20 h-11/12 w-1/2 object-contain object-bottom sm:right-6 sm:w-1/2 lg:static lg:h-72 lg:w-auto lg:pr-8 xl:h-80 xl:pr-16"
          />
        </section>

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
    </main>
  );
}
