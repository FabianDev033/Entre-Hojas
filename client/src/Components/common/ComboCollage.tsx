import { LeafCategory } from "../../assets/icons";
import { productImageUrl } from "../../utils/productImage";
import type { ComboPlant } from "../../utils/combos";

type CollagePlant = Pick<ComboPlant, "plantId" | "nombre" | "imagen">;

/**
 * Dónde va cada planta en la escena, según cuántas hay: centro horizontal (%),
 * alto (%) y si va adelante. La más grande queda en el medio y adelante; las
 * de los costados, un poco más chicas y atrás, así se ven como un grupo y no
 * como fotos pegadas.
 */
const layouts: Record<number, { x: number; h: number; front?: boolean }[]> = {
  1: [{ x: 50, h: 84, front: true }],
  2: [{ x: 32, h: 72 }, { x: 65, h: 82, front: true }],
  3: [{ x: 23, h: 66 }, { x: 77, h: 66 }, { x: 50, h: 82, front: true }],
  4: [{ x: 17, h: 60 }, { x: 83, h: 60 }, { x: 38, h: 76, front: true }, { x: 63, h: 76, front: true }],
};

/**
 * Imagen de un combo: la portada personalizada si Pedro subió una; si no, una
 * escena con las miniaturas de sus plantas agrupadas sobre un fondo suave, con
 * sombra en el piso. Las miniaturas son recortes con fondo transparente (igual
 * que en las tarjetas de la tienda). Ocupa todo el contenedor: el tamaño lo
 * pone quien lo usa.
 */
export default function ComboCollage({
  name,
  cover,
  plants,
  className = "",
}: {
  name: string;
  cover: string | null;
  plants: readonly CollagePlant[];
  className?: string;
}) {
  if (cover) {
    return <img src={productImageUrl(cover)} alt={name} className={`h-full w-full object-cover ${className}`} />;
  }

  const shown = plants.slice(0, 4);
  const extra = plants.length - shown.length;
  const slots = layouts[shown.length] ?? [];

  return (
    <div
      role="img"
      aria-label={name}
      className={`relative h-full w-full overflow-hidden bg-[radial-gradient(ellipse_at_50%_35%,var(--color-bg-light)_0%,color-mix(in_srgb,var(--color-primary)_45%,var(--color-bg-light))_100%)] ${className}`}>
      {/* Un sol detrás y el piso: le dan profundidad a la escena. */}
      <span aria-hidden="true" className="absolute left-1/2 top-[8%] aspect-square h-[62%] -translate-x-1/2 rounded-full bg-bg-light/70" />
      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[22%] bg-gradient-to-t from-primary/45 to-primary/10" />

      {shown.length === 0 ? (
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-xs text-black/50">
          <LeafCategory aria-hidden="true" className="size-8 text-primary-dark/60" />
          Sin fotos
        </span>
      ) : (
        // Cuadrado centrado: la escena no se desarma en contenedores anchos (ficha en el celu).
        <div className="absolute left-1/2 top-0 aspect-square h-full max-w-full -translate-x-1/2">
          {shown.map((plant, index) => {
            const slot = slots[index];
            return (
              <div
                key={plant.plantId}
                className={`absolute bottom-[8%] flex -translate-x-1/2 flex-col items-center justify-end ${slot.front ? "z-20" : "z-10"}`}
                style={{ left: `${slot.x}%`, height: `${slot.h}%`, width: `${slot.h * 0.8}%` }}>
                {/* Sombra en el piso. */}
                <span aria-hidden="true" className="absolute -bottom-[3%] h-[8%] w-[70%] rounded-[50%] bg-primary-darkest/25 blur-[3px]" />
                {plant.imagen ? (
                  <img
                    src={productImageUrl(plant.imagen)}
                    alt=""
                    className="relative h-full w-full object-contain object-bottom drop-shadow-[0_6px_6px_rgba(42,66,38,0.18)]"
                  />
                ) : (
                  <span className="relative flex aspect-square w-3/4 items-center justify-center rounded-full bg-bg-light/90 px-1 text-center text-[10px] leading-tight text-black/60 shadow-sm">
                    {plant.nombre}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {extra > 0 && (
        <span className="absolute bottom-2 right-2 z-30 rounded-full bg-bg-light/90 px-2 py-0.5 font-Manrope text-xs text-primary-darkest shadow-sm">
          +{extra}
        </span>
      )}
    </div>
  );
}
