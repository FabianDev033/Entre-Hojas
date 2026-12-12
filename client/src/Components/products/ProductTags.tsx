import type { Product } from "../../contexts/ProductsContext";
import { offerTitle } from "../../utils/offers";

const pill = "rounded-full px-2 font-Manrope text-xs leading-5 whitespace-nowrap";

/** Etiquetitas de estado de un producto del panel (agotada, stock bajo, oferta, oculto, deshabilitado). */
export default function ProductTags({
  product,
  withStock = false,
  className = "",
}: {
  product: Product;
  /** Incluir Agotada / Stock bajo (la tabla de la compu los muestra al lado del número). */
  withStock?: boolean;
  className?: string;
}) {
  const stockTag = withStock
    ? product.stock === 0
      ? <span className={`${pill} bg-cancel text-bg-light`}>Agotada</span>
      : product.stockBajo && <span className={`${pill} bg-cancel/15 text-cancel`}>Stock bajo</span>
    : null;
  if (!stockTag && !product.oferta && product.visible && product.habilitado) return null;
  return (
    <span className={`flex flex-wrap gap-1 ${className}`}>
      {stockTag}
      {product.oferta && (
        <span className={`${pill} ${product.oferta.disponible ? "bg-primary/30 text-primary-dark" : "bg-black/5 text-black/50"}`}>
          Oferta {offerTitle(product.oferta)}
        </span>
      )}
      {!product.visible && <span className={`${pill} bg-cancel/15 text-cancel`}>Oculto</span>}
      {!product.habilitado && <span className={`${pill} bg-cancel/15 text-cancel`}>Deshabilitado</span>}
    </span>
  );
}
