import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Whatsapp,
  Instagram,
  Mail,
  Plants1,
  Plants2,
  Plants3,
  Plants4,
  Logo,
} from "../../assets/images";
import { AboutA, AboutB } from "./AboutIdeas";
import { DevCredit, ImageViewer } from "../../Components/common";

const plants = [Plants1, Plants2, Plants3, Plants4];

/** Segundos que tarda en pasar una tanda completa de fotos. */
const SECONDS_PER_LOOP = 40;
/** Pausa del desplazamiento automático después de que la persona lo toca. */
const RESUME_DELAY_MS = 2500;

/**
 * Carrusel que avanza solo pero que también se puede deslizar a mano. Las
 * fotos van repetidas tres veces y, cuando nadie lo toca, el scroll se
 * recoloca en la tanda del medio para que nunca llegue a un borde.
 */
function usePlantsCarousel(paused: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const idleAt = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let position = 0;
    let lastTime = 0;
    let frame = 0;
    const loopWidth = () => el.scrollWidth / 3;

    const recenter = () => {
      const width = loopWidth();
      if (!width) return;
      let shift = 0;
      while (el.scrollLeft + shift < width * 0.5) shift += width;
      while (el.scrollLeft + shift >= width * 1.5) shift -= width;
      if (!shift) return;
      el.scrollLeft += shift;
      position += shift;
    };

    const tick = (time: number) => {
      const delta = lastTime ? Math.min(time - lastTime, 100) : 0;
      lastTime = time;
      if (!paused && !reduceMotion && time >= idleAt.current) {
        // Si la persona movió el carrusel, seguimos desde donde lo dejó.
        // (scrollLeft se redondea, por eso se guarda la posición aparte).
        if (Math.abs(el.scrollLeft - position) > 2) position = el.scrollLeft;
        position += (loopWidth() / SECONDS_PER_LOOP) * (delta / 1000);
        el.scrollLeft = position;
        recenter();
      }
      frame = requestAnimationFrame(tick);
    };

    const hold = () => {
      idleAt.current = performance.now() + RESUME_DELAY_MS;
    };
    // Cuando termina de moverse a mano, se recoloca sin cortarle el impulso.
    let settleTimer = 0;
    const onScroll = () => {
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(recenter, 200);
    };

    position = el.scrollLeft;
    recenter();
    el.addEventListener("pointerdown", hold);
    el.addEventListener("touchstart", hold, { passive: true });
    el.addEventListener("touchmove", hold, { passive: true });
    el.addEventListener("wheel", hold, { passive: true });
    el.addEventListener("scroll", onScroll, { passive: true });
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settleTimer);
      el.removeEventListener("pointerdown", hold);
      el.removeEventListener("touchstart", hold);
      el.removeEventListener("touchmove", hold);
      el.removeEventListener("wheel", hold);
      el.removeEventListener("scroll", onScroll);
    };
  }, [paused]);

  return ref;
}

const contacts = [
  { label: "WhatsApp", value: "2657 20-2434", icon: Whatsapp },
  { label: "Instagram", value: "Entre.Hojas", icon: Instagram },
  { label: "Correo electrónico", value: "EntreHojas@gmail.com", icon: Mail },
];

/** Prototipo: /about?idea=a o /about?idea=b muestran las propuestas. */
export default function About() {
  const idea = new URLSearchParams(window.location.search).get("idea");
  if (idea === "a") return <AboutA />;
  if (idea === "b") return <AboutB />;
  return <CurrentAbout />;
}

function CurrentAbout() {
  const navigate = useNavigate();
  const carouselPlants = [...plants, ...plants, ...plants];
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const carouselRef = usePlantsCarousel(viewerIndex !== null);

  return (
    <main className="flex min-h-[calc(100svh-3.75rem)] w-full flex-col items-center gap-7 bg-bg-dark px-4 lg:bg-transparent pb-28 pt-6 text-black sm:gap-9 sm:pt-8 lg:pb-16">
      <section className="flex w-full max-w-3xl flex-col items-center gap-4 text-center">
        <button
          type="button"
          onClick={() => navigate("/")}
          aria-label="Ir al inicio"
          className="flex size-16 items-center justify-center rounded-full bg-primary/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary">
          <img src={Logo} alt="" className="size-9 object-contain" />
        </button>
        <h1 className="font-Outfit text-2xl font-semibold sm:text-3xl">
          Entre Hojas
        </h1>
        <div
          className="h-1 w-12 rounded-full bg-secondary"
          aria-hidden="true"
        />
        <div className="flex max-w-2xl flex-col gap-2 font-Manrope text-base leading-relaxed text-black/85 sm:text-base">
          <p>
            En Entre Hojas cultivamos nuestras plantas con nuestras propias
            manos.
          </p>
          <p>
            Dedicamos tiempo y cuidado a cada una para que llegue a tu hogar en
            las mejores condiciones.
          </p>
        </div>
      </section>

      <section
        aria-label="Plantas de Entre Hojas"
        className="w-full max-w-5xl">
        <div
          ref={carouselRef}
          className="flex overflow-x-auto overscroll-x-contain scrollbar-none">
          {carouselPlants.map((plant, index) => (
            <button
              type="button"
              key={`${index}-${plant}`}
              onClick={() => setViewerIndex(index % plants.length)}
              aria-label={`Ver planta ${(index % plants.length) + 1} en pantalla completa`}
              className="block w-56 shrink-0 cursor-zoom-in px-2 sm:w-72 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-secondary">
              <img
                src={plant}
                alt=""
                draggable={false}
                className="h-40 w-full rounded-xl object-cover shadow-sm sm:h-52"
              />
            </button>
          ))}
        </div>
        <ImageViewer
          index={viewerIndex}
          onClose={() => setViewerIndex(null)}
          images={plants.map((src, index) => ({
            src,
            alt: `Planta de Entre Hojas ${index + 1}`,
          }))}
        />
      </section>

      <div className="flex flex-col gap-2 text-center font-Outfit text-2xl font-medium leading-snug">
        <span>Elegí tu planta</span>
        <span className="text-secondary">Nosotros hacemos el resto.</span>
      </div>

      <section className="w-full max-w-2xl rounded-2xl border border-secondary/20 px-5 py-4 shadow-sm sm:px-7 sm:py-5">
        <h2 className="mb-2 font-Outfit text-lg font-medium sm:text-xl">
          Contactanos
        </h2>
        <ul>
          {contacts.map(({ label, value, icon }, index) => (
            <li
              key={label}
              className={`flex min-h-12 items-center gap-3 py-3 font-Manrope text-sm sm:text-base ${
                index < contacts.length - 1 ? "border-b border-black/20" : ""
              }`}>
              <img
                src={icon}
                alt=""
                aria-hidden="true"
                className="size-6 shrink-0 object-contain"
              />
              <span className="sr-only">{label}: </span>
              <span className="break-all">{value}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* En escritorio la firma ya está en el pie de la tienda. */}
      <p className="font-Manrope text-sm text-black/50 lg:hidden">
        <DevCredit prefix="Sitio desarrollado por" />
      </p>
    </main>
  );
}
