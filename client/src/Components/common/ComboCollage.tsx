import { productImageUrl } from "../../utils/productImage";
import type { ComboPlant } from "../../utils/combos";

/**
 * Imagen de un combo: la portada personalizada si Pedro subió una; si no, un
 * collage con las imágenes de sus plantas (2 lado a lado, 3 o 4 en grilla).
 * Ocupa todo el contenedor: el tamaño lo pone quien lo usa.
 */
export default function ComboCollage({
  name,
  cover,
  plants,
  className = "",
}: {
  name: string;
  cover: string | null;
  plants: readonly Pick<ComboPlant, "plantId" | "nombre" | "imagen">[];
  className?: string;
}) {
  if (cover) {
    return <img src={productImageUrl(cover)} alt={name} className={`h-full w-full object-cover ${className}`} />;
  }
  const shown = plants.slice(0, 4);
  if (shown.length === 0) {
    return (
      <div role="img" aria-label={name} className={`flex h-full w-full items-center justify-center bg-bg-order text-xs text-black/50 ${className}`}>
        Sin fotos
      </div>
    );
  }
  const grid = shown.length <= 2 ? "grid-cols-2" : "grid-cols-2 grid-rows-2";
  return (
    <div role="img" aria-label={name} className={`grid h-full w-full gap-0.5 bg-bg-order ${grid} ${className}`}>
      {shown.map((plant, index) => (
        <div
          key={plant.plantId}
          className={`flex min-h-0 min-w-0 items-center justify-center overflow-hidden bg-bg-light ${shown.length === 3 && index === 0 ? "row-span-2" : ""}`}>
          {plant.imagen ? (
            <img src={productImageUrl(plant.imagen)} alt="" className="h-full w-full object-contain p-1" />
          ) : (
            <span className="px-1 text-center text-xs text-black/50">{plant.nombre}</span>
          )}
        </div>
      ))}
    </div>
  );
}
