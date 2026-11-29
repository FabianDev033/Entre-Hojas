import { useState } from "react";
import { PotusPromo10Off } from "../../assets/images";
import { Truck, Plant } from "../../assets/icons";
import { LeafGradientBackground } from "../../Components/common";
import { ProductList } from "../../Components/mainLayout";
const categories = [
  { name: "Todo", family: "AllPlants" },
  { name: "Ofertas", family: "Ofertas" },
  { name: "Singonio", family: "Singonio" },
  { name: "Potus", family: "Potus" },
  { name: "Monstera", family: "Monstera" },
  { name: "Maranta", family: "Maranta" },
  { name: "Calathea", family: "Calathea" },
  {
    name: "Philodendro",
    family: "Philodendro",
  },
  { name: "Anturio", family: "Anturio" },
];
const features = [
  { name: "San Luis y Villa Mercedes", icon: Truck },
  { name: "Cultivadas Localmente", icon: Plant },
];

export default function Home() {
  const [selectedFamily, setSelectedFamily] = useState("AllPlants");

  return (
    <main className="w-full flex flex-col items-center text-white gap-0">
      <div className="relative isolate w-full">
        <LeafGradientBackground />
        <section className="relative z-10 grid w-full grid-cols-2 gap-4 px-3 text-primary-darkest">
          {features.map((feature, index) => (
            <div
              key={index}
              className="w-full border border-primary-darkest/70 rounded-lg flex gap-2 justify-start items-center px-2 py-2">
              <feature.icon className="w-5 h-5 text-primary-darkest" />
              <span className="text-xs font-Manrope flex">{feature.name}</span>
            </div>
          ))}
        </section>
        <section
          aria-label="Promoción destacada"
          className="relative z-10 isolate w-full h-70 flex flex-col gap-15 overflow-hidden transparent md:aspect-[16/7]">
          <h1 className="relative left-3 top-4 z-10 font-Outfit text-3xl font-semibold leading-[0.9] text-primary-darkest">
            <span className="block pb-1">¡Oferta</span>
            <span className="block">Para tu hogar!</span>
          </h1>
          <img
            src={PotusPromo10Off}
            alt="Potus en maceta"
            className="absolute bottom-[0%] -right-2 z-20 h-full w-contain object-contain object-bottom md:right-[4%] md:h-[88%] md:w-[45%] "
          />
          <div className="flex flex-col gap-4 h-full">
            <p className="relative left-3 z-10 font-Outfit text-[clamp(1.1rem,3.2vw,2.5rem)] font-medium text-primary-darkest">
              Potus comun x3
            </p>
            <div className="flex flex-col gap-2">
              <div className="relative left-3 z-10 flex h-12 w-[70%] items-center gap-[3%] rounded-2xl font-Manrope bg-bg-light px-4 md:h-[17%] md:w-[52%] border border-primary-darkest/70">
                <span className="text-2xl font-medium font-base leading-none text-primary-darkest">
                  $18.000
                </span>
                <span className="whitespace-nowrap font-Manrope font-normal text-sm text-black/60 line-through">
                  $20.000
                </span>
              </div>
              <div className="relative left-3 z-10 flex justify-center h-11 w-40 items-center gap-[3%] rounded-2xl font-Manrope font-light text-lg bg-primary-dark px-4 md:h-[17%] md:w-[52%] border border-primary-darkest/70">
                <span>Comprar ahora</span>
              </div>
            </div>
          </div>
        </section>
        <section className="relative z-10 flex overflow-x-auto scrollbar-none gap-2 sm:gap-8 w-full max-w-6xl h-fit px-4 py-3">
          {categories.map((category) => (
            <button
              type="button"
              key={category.name}
              aria-pressed={selectedFamily === category.family}
              className={`flex shrink-0 flex-col items-center gap-0 border px-5 py-2 rounded-full border-black/20 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest ${selectedFamily === category.family ? "bg-primary" : "bg-bg-light"}`}
              onClick={() => setSelectedFamily(category.family)}>
              <span className="text-sm font-Outfit text-black">
                {category.name}
              </span>
            </button>
          ))}
        </section>
      </div>
      <section className="w-full h-full">
        <ProductList family={selectedFamily} showTitle={false} />
      </section>
    </main>
  );
}
