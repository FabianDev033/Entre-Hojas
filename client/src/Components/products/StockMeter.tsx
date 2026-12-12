import type { Product } from "../../contexts/ProductsContext";
import { productImageUrl } from "../../utils/productImage";
import { LeafCategory } from "../../assets/icons";
import FadeInImage from "../common/FadeInImage";
import { stockLevel, type StockLevel } from "./stock";

const levelFill: Record<StockLevel, string> = {
  out: "bg-cancel",
  low: "bg-cancel",
  few: "bg-warn",
  ok: "bg-primary-dark",
};

/**
 * Barrita de stock: lo que hay, lo que se va a sumar (más claro) y una marca en
 * el aviso de stock bajo. La escala llega a 20 unidades (o 4 veces el aviso).
 */
export function StockMeter({ product, adding = 0 }: { product: Product; adding?: number }) {
  const scale = Math.max(20, product.stockMinimo * 4);
  const current = Math.min(100, (product.stock / scale) * 100);
  const added = Math.min(100 - current, (adding / scale) * 100);
  return (
    <div aria-hidden="true" className="relative h-2 w-full rounded-full bg-bg-darker">
      <div
        className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-200 ${levelFill[stockLevel(product)]}`}
        style={{ width: `${current}%` }}
      />
      {added > 0 && (
        <div
          className="absolute inset-y-0 rounded-r-full bg-mauve-strong transition-[width] duration-200"
          style={{ left: `${current}%`, width: `${added}%` }}
        />
      )}
      {product.stockMinimo > 0 && (
        <div
          className="absolute -top-1 h-4 w-0.5 rounded-full bg-black/45"
          style={{ left: `${Math.min(100, (product.stockMinimo / scale) * 100)}%` }}
        />
      )}
    </div>
  );
}

/** Foto chica de la planta; sin foto, una hojita. */
export function PlantThumb({ product, className = "" }: { product: Product; className?: string }) {
  const src = productImageUrl(product.imagen);
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-bg-darker ${className}`}>
      {src ? (
        <FadeInImage src={src} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <LeafCategory aria-hidden="true" className="size-1/2 text-black/40" />
      )}
    </span>
  );
}
