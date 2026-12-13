import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { PotusPromo10Off } from "../../assets/images";
import { ComboCollage } from "../common";
import type { FeaturedOffer } from "../../hooks/useFeaturedOffer";
import { comboContents, comboSavings, type ComboCard } from "../../utils/combos";
import { productImageUrl } from "../../utils/productImage";
import { discountedUnit, storeMoney } from "../../utils/quantityOffer";

/** Cada cuánto pasa a la siguiente promo (Fabián pidió entre 5 y 10 s). */
const SLIDE_MS = 7000;

interface Slide {
  key: string;
  title: [string, string];
  subtitle: string;
  price?: number;
  regular?: number;
  cta: string;
  href: string;
  image: ReactNode;
}

const imageClass =
  "absolute bottom-0 -right-2 z-20 h-11/12 w-1/2 object-contain object-bottom sm:right-6 sm:w-1/2 lg:static lg:h-72 lg:w-auto lg:pr-8 xl:h-80 xl:pr-16";

function offerSlide(offer: FeaturedOffer): Slide {
  return {
    key: `oferta-${offer.plantId}`,
    title: ["¡Oferta", "Para tu hogar!"],
    subtitle: `${[offer.familia, offer.nombre].filter(Boolean).join(" ")} x${offer.oferta.cantidad}`,
    price: offer.oferta.precio,
    regular: discountedUnit(offer.precio, offer.discount) * offer.oferta.cantidad,
    cta: "Comprar ahora",
    href: `/detalle/${offer.plantId}?cantidad=${offer.oferta.cantidad}`,
    image: (
      <img
        src={offer.imagen ? productImageUrl(offer.imagen) : PotusPromo10Off}
        alt={`${offer.nombre} incluido en la oferta`}
        className={imageClass}
      />
    ),
  };
}

function comboSlide(combo: ComboCard): Slide {
  return {
    key: `combo-${combo.id}`,
    title: ["¡Combo", "Para tu hogar!"],
    subtitle: combo.nombre,
    price: combo.precio,
    regular: comboSavings(combo) > 0 ? combo.precioSuelto : undefined,
    cta: "Ver combo",
    href: `/combo/${combo.id}`,
    image: (
      // El collage va en un recuadro: con varias plantas no se puede recortar como una sola foto.
      <div className="absolute bottom-4 right-3 z-20 aspect-square h-3/5 overflow-hidden rounded-2xl shadow-md sm:right-6 sm:h-2/3 lg:static lg:mr-8 lg:h-72 xl:mr-16 xl:h-80">
        <ComboCollage
          name={`${combo.nombre}: ${comboContents(combo.plantas)}`}
          cover={combo.portada}
          plants={combo.plantas}
        />
      </div>
    ),
  };
}

const defaultSlide: Slide = {
  key: "tienda",
  title: ["Plantas", "para tu hogar"],
  subtitle: "Cultivadas localmente en San Luis",
  cta: "Ver plantas",
  href: "/categories/AllPlants",
  image: <img src={PotusPromo10Off} alt="Potus en maceta" className={imageClass} />,
};

/**
 * Hero del inicio: la oferta destacada y los combos destacados se turnan cada
 * {@link SLIDE_MS} ms con un fundido. Se frena mientras el mouse o el foco
 * están encima, y los puntos permiten elegir una a mano. Con "reducir
 * movimiento" el cambio es directo, sin animación.
 */
export default function HeroCarousel({
  offer,
  combos,
}: {
  offer: FeaturedOffer | null | undefined;
  combos: readonly ComboCard[] | undefined;
}) {
  const navigate = useNavigate();
  const slides = [...(offer ? [offerSlide(offer)] : []), ...(combos ?? []).map(comboSlide)];
  if (slides.length === 0) slides.push(defaultSlide);

  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const active = current % slides.length;

  useEffect(() => {
    if (paused || slides.length < 2) return;
    const timer = window.setTimeout(() => setCurrent((index) => (index + 1) % slides.length), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [active, paused, slides.length]);

  return (
    <section
      aria-label="Promociones destacadas"
      aria-roledescription="carrusel"
      className="relative z-10 mx-auto w-full lg:max-w-6xl lg:px-8 lg:pt-4"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
      }}>
      <h1 className="sr-only">Entre Hojas: plantas para tu hogar</h1>
      <div className="grid">
        {slides.map((slide, index) => {
          const isActive = index === active;
          return (
            <div
              key={slide.key}
              role="group"
              aria-roledescription="diapositiva"
              aria-label={`${index + 1} de ${slides.length}`}
              aria-hidden={!isActive}
              inert={!isActive}
              className={`relative flex h-72 w-full flex-col overflow-hidden transition-[opacity,transform] duration-700 ease-out [grid-area:1/1] motion-reduce:transition-none sm:h-80 lg:grid lg:h-auto lg:grid-cols-[1fr_auto] lg:items-center lg:gap-8 lg:overflow-visible ${
                isActive ? "translate-x-0 opacity-100" : "pointer-events-none translate-x-6 opacity-0"
              }`}>
              <div className="relative z-30 flex h-full flex-col gap-4 px-3 pt-4 sm:px-6 sm:pt-6 lg:h-auto lg:gap-6 lg:p-0">
                <h2 className="font-Outfit text-3xl font-semibold leading-8 text-primary-darkest sm:text-4xl sm:leading-10 lg:text-4xl lg:leading-10 xl:text-5xl xl:leading-12">
                  {slide.title[0]}
                  <span className="block">{slide.title[1]}</span>
                </h2>
                <p className="line-clamp-2 max-w-1/2 font-Outfit text-lg font-medium text-primary-darkest sm:text-2xl lg:max-w-none lg:text-xl">
                  {slide.subtitle}
                </p>
                <div className="flex flex-col items-start gap-2 sm:gap-4 lg:flex-row lg:items-center lg:gap-8">
                  {slide.price !== undefined && (
                    <div className="flex h-12 items-center gap-2 rounded-2xl border border-primary-darkest/70 bg-bg-light px-4 font-Manrope lg:min-w-56 lg:gap-4 lg:rounded-xl lg:px-4">
                      <span className="text-2xl font-medium leading-none text-primary-darkest">
                        {storeMoney.format(slide.price)}
                      </span>
                      {slide.regular !== undefined && (
                        <span className="whitespace-nowrap text-sm text-black/60 line-through">
                          {storeMoney.format(slide.regular)}
                        </span>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate(slide.href)}
                    className="flex h-12 cursor-pointer items-center justify-center rounded-2xl border border-primary-darkest/70 bg-primary-dark px-6 font-Manrope text-lg font-light text-bg-light shadow-md transition hover:bg-primary-darkest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest lg:w-48 lg:rounded-xl lg:text-xl">
                    {slide.cta}
                  </button>
                </div>
              </div>
              {slide.image}
            </div>
          );
        })}
      </div>
      {slides.length > 1 && (
        <div className="relative z-30 flex justify-center gap-2 pt-2 lg:justify-start lg:pt-4">
          {slides.map((slide, index) => (
            <button
              key={slide.key}
              type="button"
              aria-label={`Ver promoción ${index + 1} de ${slides.length}`}
              aria-current={index === active}
              onClick={() => setCurrent(index)}
              className="flex h-6 cursor-pointer items-center px-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest">
              <span
                className={`block h-2 rounded-full transition-all duration-300 motion-reduce:transition-none ${
                  index === active ? "w-6 bg-primary-dark" : "w-2 bg-primary-darkest/30"
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
