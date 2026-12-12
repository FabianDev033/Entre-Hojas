import { LeafBg } from "../../assets/icons";

// MOBILE: patrón original, posiciones en % del ancho
const leavesMobile = [
  "-left-10 -top-9 rotate-[60deg]",
  "left-[30%] -top-3 rotate-[90deg]",
  "-right-12 top-0 rotate-[0deg]",
  "left-[3%] top-[55%] rotate-[0deg] scale-x-[-1]",
  "right-[13%] -bottom-[20%] rotate-[0deg]",
];

// DESKTOP: 10 hojas de UN tile (1280 x 410px).
// left/top = centro de la hoja (se centra con translate).
const leavesDesktop = [
  "left-[199px] top-[55px] rotate-[90deg]",
  "left-[375px] top-[298px] rotate-[0deg]",
  "left-[508px] top-[63px] rotate-[0deg]",
  "left-[630px] top-[319px] scale-x-[-1]",
  "left-[722px] top-[135px] scale-x-[-1]",
  "left-[838px] top-[357px] rotate-[90deg]",
  "left-[1014px] top-[196px] rotate-[0deg]",
  "left-[1149px] top-[370px] rotate-[0deg]",
  "left-[-11px] top-[3px] scale-x-[-1]",
  "left-[81px] top-[237px] scale-x-[-1]",
];

const COLUMNS = 3; // 3 x 1280px = 3840px (cubre hasta 4K)
const ROWS = 2; // 2 x 410px = 820px (el hero mide 520px)

type Props = {
  /**
   * true (inicio): la página empieza debajo del header, así que el fondo sube para cubrirlo.
   * false (layout): el fondo ya arranca arriba de todo, junto con el header.
   */
  underHeader?: boolean;
  /** Solo desde lg (en el celu la página tiene su propio header). */
  desktopOnly?: boolean;
  /** Solo la franja del encabezado (240px), para que las tarjetas queden sobre fondo liso. */
  short?: boolean;
};

export default function LeafGradientBackground({ underHeader = true, desktopOnly = false, short = false }: Props) {
  const offset = underHeader ? "-top-16 lg:-top-20 xl:-top-22" : "top-0";
  return (
    <div
      className={`pointer-events-none absolute inset-x-0 bottom-0 ${short ? "h-60" : "h-130"} overflow-hidden ${offset} ${desktopOnly ? "hidden lg:block" : ""}`}
      aria-hidden="true">
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,#A8C09A_0%,#A8C09A_40%,#F5F1E8_100%)]" />

      {/* Mobile: patrón original (se oculta desde md) */}
      <div className="absolute inset-0 md:hidden">
        {[0, 1].map((set) => (
          <div
            key={set}
            className={`absolute inset-x-0 h-1/2 ${set === 1 ? "top-90" : "top-0"}`}>
            {leavesMobile.map((position) => (
              <LeafBg
                key={position}
                className={`absolute h-24 w-24 text-[#F5F1E8] opacity-70 sm:h-32 sm:w-32 ${position}`}
              />
            ))}
          </div>
        ))}
      </div>

      {/* Desktop: patrón repetido en horizontal y vertical (visible desde md) */}
      <div className="absolute left-0 top-0 hidden md:grid grid-cols-[repeat(3,1280px)] auto-rows-[410px]">
        {Array.from({ length: COLUMNS * ROWS }).map((_, tile) => (
          <div key={tile} className="relative">
            {leavesDesktop.map((position) => (
              <LeafBg
                key={position}
                className={`absolute h-32 w-32 -translate-x-1/2 -translate-y-1/2 text-[#F5F1E8] opacity-70 ${position}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
