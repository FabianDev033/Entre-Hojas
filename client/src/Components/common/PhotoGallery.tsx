import { useRef, useState, type ReactNode } from "react";

export interface GallerySlide {
  key: string | number;
  content: ReactNode;
  /** Versión chica para la columna de miniaturas de la compu. */
  thumb: ReactNode;
}

interface PhotoGalleryProps {
  slides: GallerySlide[];
  /**
   * Alto y proporción del recuadro en el celu; en tablet y compu siempre es cuadrado.
   * Si una tarjeta tapa el borde de abajo, `--photo-covered` dice cuánto: la foto y los botones quedan por encima.
   */
  frameClassName: string;
  /** Si está, muestra el botón de pantalla completa. */
  onExpand?: (index: number) => void;
  /** Lo que va encima de la foto, como la etiqueta "Combo". */
  children?: ReactNode;
}

/**
 * Galería de una ficha. En celu y tablet se desliza con el dedo; en la compu,
 * donde no se puede deslizar con el mouse, tiene las miniaturas al costado y la
 * foto cambia al pasar por encima (o con Tab).
 */
export default function PhotoGallery({ slides, frameClassName, onExpand, children }: PhotoGalleryProps) {
  const [current, setCurrent] = useState(0);
  // Se baja primero la foto que se ve. Recién cuando llegó se piden las demás, de a una por delante.
  const [isFirstLoaded, setIsFirstLoaded] = useState(false);
  const [furthest, setFurthest] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const hasSeveral = slides.length > 1;

  const handleScroll = () => {
    const row = scrollRef.current;
    if (!row) return;
    const index = Math.round(row.scrollLeft / row.clientWidth);
    setCurrent(index);
    setFurthest((previous) => Math.max(previous, index));
  };

  // Sin animación: al recorrer las miniaturas, la foto tiene que cambiar en el momento.
  const show = (index: number) => {
    const row = scrollRef.current;
    row?.scrollTo({ left: index * row.clientWidth, behavior: "instant" });
  };

  return (
    <div className="lg:flex lg:gap-3">
      {hasSeveral && (
        // La lista va absoluta para que la altura la ponga la foto: si hay muchas, se desplaza.
        <div className="relative hidden w-18 shrink-0 lg:block">
          <ul className="absolute inset-0 flex flex-col gap-2 overflow-y-auto p-1 scrollbar-none">
            {slides.map((slide, index) => (
              <li key={slide.key} className="shrink-0">
                <button
                  type="button"
                  aria-label={`Ver foto ${index + 1} de ${slides.length}`}
                  aria-current={current === index}
                  onMouseEnter={() => show(index)}
                  onFocus={() => show(index)}
                  onClick={() => show(index)}
                  className={`block size-16 cursor-pointer overflow-hidden rounded-lg outline-2 transition-[outline-color,opacity] duration-150 ${
                    current === index ? "outline-black/30" : "opacity-75 outline-transparent"
                  }`}>
                  {slide.thumb}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="relative lg:min-w-0 lg:flex-1">
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          onLoadCapture={() => setIsFirstLoaded(true)}
          className={`relative left-1/2 flex w-screen -translate-x-1/2 snap-x snap-mandatory overflow-x-auto scroll-smooth shadow-[0_4px_4px_rgba(0,0,0,0.15)] scrollbar-none md:left-auto md:aspect-square md:h-auto md:w-full md:translate-x-0 md:rounded-xl ${frameClassName}`}>
          {slides.map((slide, index) => (
            <div key={slide.key} className="h-full w-full shrink-0 snap-center">
              {index <= furthest + (isFirstLoaded ? 1 : 0) && slide.content}
            </div>
          ))}
        </div>

        {onExpand && (
          <button
            type="button"
            onClick={() => onExpand(current)}
            aria-label="Ver foto en pantalla completa"
            className="absolute right-3 bottom-[calc(0.75rem+var(--photo-covered,0px))] z-20 flex size-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden="true">
              <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
            </svg>
          </button>
        )}

        {hasSeveral && (
          <span
            aria-hidden="true"
            className="absolute bottom-[calc(0.75rem+var(--photo-covered,0px))] left-1/2 z-20 flex h-6 -translate-x-1/2 items-center rounded-full bg-bg-light/90 px-3 font-Manrope text-xs font-medium text-black tabular-nums shadow-[0_1px_4px_rgba(0,0,0,0.18)] lg:hidden">
            {current + 1}/{slides.length}
          </span>
        )}
        {children}
      </div>
    </div>
  );
}
