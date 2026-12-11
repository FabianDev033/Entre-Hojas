import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AnturioIcon,
  CalatheaIcon,
  MarantaIcon,
  MonsteraIcon,
  PhilodendroIcon,
  PotusIcon,
  PotusPromo10Off,
  PromoIcon,
  SingonioIcon,
} from "../../assets/images";
import { Truck, Plant } from "../../assets/icons";
import { LeafGradientBackground } from "../../Components/common";
import { ProductList } from "../../Components/mainLayout";

const categories = [
  { name: "Ofertas", family: "Ofertas", image: PromoIcon },
  { name: "Singonio", family: "Singonio", image: SingonioIcon },
  { name: "Potus", family: "Potus", image: PotusIcon },
  { name: "Monstera", family: "Monstera", image: MonsteraIcon },
  { name: "Maranta", family: "Maranta", image: MarantaIcon },
  { name: "Calathea", family: "Calathea", image: CalatheaIcon },
  { name: "Philodendro", family: "Philodendro", image: PhilodendroIcon },
  { name: "Anturio", family: "Anturio", image: AnturioIcon },
];
const desktopCategories = [
  { name: "Todas", family: "AllPlants", image: PotusIcon },
  ...categories,
];
const mobileCategories = [
  { name: "Todo", family: "AllPlants" },
  ...categories,
];

const features = [
  { name: "San Luis y Villa Mercedes", icon: Truck },
  { name: "Cultivadas localmente", icon: Plant },
];

export default function Home() {
  const [selectedFamily, setSelectedFamily] = useState("AllPlants");
  const navigate = useNavigate();

  return (
    <main className="w-full text-primary-darkest">
      <div className="relative isolate w-full">
        <LeafGradientBackground />

        <section
          aria-label="Información de la tienda"
          className="relative z-10 mx-auto w-full max-w-360 px-3 pt-2 sm:px-6 lg:px-8 lg:pt-4 xl:px-10">
          <ul className="grid w-full grid-cols-2 gap-2 sm:gap-4 lg:flex lg:w-fit lg:gap-6 lg:rounded-xl lg:border lg:border-primary-darkest/50 lg:px-4 lg:py-2 xl:px-6 xl:py-3">
            {features.map((feature) => (
              <li
                key={feature.name}
                className="flex min-h-10 items-center gap-2 rounded-lg border border-primary-darkest/50 px-2 py-2 sm:gap-3 sm:px-4 lg:min-h-0 lg:border-0 lg:p-0">
                <feature.icon className="h-5 w-5 shrink-0 text-primary-darkest sm:h-6 sm:w-6 lg:h-5 lg:w-5 xl:h-6 xl:w-6" />
                <span className="font-Manrope text-xs leading-4 sm:text-sm lg:whitespace-nowrap xl:text-base">
                  {feature.name}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-label="Promoción destacada"
          className="relative z-10 mx-auto flex h-72 w-full max-w-360 flex-col overflow-hidden sm:h-80 lg:grid lg:h-104 lg:grid-cols-2 lg:items-center lg:gap-8 lg:px-8 xl:h-128 xl:px-10">
          <div className="relative z-30 flex h-full flex-col gap-4 px-3 pt-4 sm:px-6 sm:pt-6 lg:h-auto lg:gap-6 lg:p-0 xl:gap-8">
            <h1 className="font-Outfit text-3xl font-semibold leading-8 text-primary-darkest sm:text-4xl sm:leading-10 lg:text-5xl lg:leading-12 xl:text-6xl xl:leading-16">
              ¡Oferta
              <span className="block">Para tu hogar!</span>
            </h1>
            <p className="font-Outfit text-lg font-medium text-primary-darkest sm:text-2xl lg:text-xl xl:text-2xl">
              Potus común x3
            </p>
            <div className="flex flex-col items-start gap-2 sm:gap-4 lg:flex-row lg:items-center">
              <div className="flex h-12 items-center gap-2 rounded-2xl border border-primary-darkest/70 bg-bg-light px-4 font-Manrope lg:h-12 lg:gap-3 xl:h-16 xl:gap-4 xl:rounded-xl xl:px-8">
                <span className="text-2xl font-medium leading-none text-primary-darkest xl:text-3xl">
                  $18.000
                </span>
                <span className="whitespace-nowrap text-sm text-black/60 line-through xl:text-base">
                  $20.000
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate("/categories/Ofertas")}
                className="flex h-12 cursor-pointer items-center justify-center rounded-2xl border border-primary-darkest/70 bg-primary-dark px-6 font-Manrope text-lg font-light text-bg-light shadow-md transition hover:bg-primary-darkest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest xl:h-16 xl:rounded-xl xl:px-8 xl:text-xl">
                Comprar ahora
              </button>
            </div>
          </div>
          <img
            src={PotusPromo10Off}
            alt="Potus en maceta incluido en la oferta"
            className="absolute bottom-0 -right-2 z-20 h-11/12 w-3/5 object-contain object-bottom sm:right-6 sm:w-1/2 lg:static lg:h-96 lg:w-full xl:h-120"
          />
        </section>

        <section className="relative z-10 mx-auto w-full max-w-360 pb-4 pt-2 lg:px-8 lg:pb-8 lg:pt-4 xl:px-10">
          <h2 className="mb-4 hidden px-6 font-Outfit text-2xl font-medium md:block lg:px-0 xl:text-3xl">
            Explora por categoría
          </h2>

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
          </div>

          <div className="scrollbar-none hidden snap-x gap-3 overflow-x-auto px-6 pb-4 md:flex lg:grid lg:grid-cols-9 lg:overflow-visible lg:px-0 xl:gap-4">
            {desktopCategories.map((category) => (
              <button
                type="button"
                key={category.family}
                aria-pressed={selectedFamily === category.family}
                onClick={() => setSelectedFamily(category.family)}
                className={`flex w-28 shrink-0 cursor-pointer snap-start flex-col items-center gap-2 rounded-2xl px-2 py-3 shadow-sm transition hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest lg:w-auto xl:gap-3 xl:py-4 ${selectedFamily === category.family ? "bg-primary" : "bg-bg"}`}>
                <img
                  src={category.image}
                  alt=""
                  aria-hidden="true"
                  className="h-12 w-12 object-contain xl:h-16 xl:w-16"
                />
                <span className="font-Outfit text-sm lg:text-sm xl:text-base">
                  {category.name}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>

      <section className="w-full bg-bg-light">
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
