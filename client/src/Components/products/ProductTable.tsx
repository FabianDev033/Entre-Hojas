import { Link } from "react-router-dom";
import { Pen } from "../../assets/icons";
import type { Product } from "../../contexts/ProductsContext";
import { DiscountBadge } from "../common";
import { PlantThumb } from "./StockMeter";
import ProductTags from "./ProductTags";
import VisibilityToggle from "./VisibilityToggle";

const columns =
  "grid-cols-[4rem_minmax(0,2.2fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.6fr)_5rem_6rem]";

const money = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

const finalPrice = (product: Product) => product.precio * (1 - Math.max(0, product.discount) / 100);

const pill = "rounded-full px-2 font-Manrope text-xs leading-5 whitespace-nowrap";

/** Lista de Productos en la compu: mismo estilo que la tabla de stock. */
export default function ProductTable({ products }: { products: Product[] }) {
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-2xl bg-bg-light shadow-md">
      <div className={`grid ${columns} items-center bg-bg px-4 py-3 font-Outfit text-sm text-black/60`}>
        <span>ID</span>
        <span>Planta</span>
        <span>Familia</span>
        <span>Stock</span>
        <span>Precio</span>
        <span className="text-right">Ventas</span>
        <span className="sr-only">Acciones</span>
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto pb-8">
        {products.map((product) => (
          <li
            key={product.id}
            className={`grid ${columns} min-h-16 items-center border-b border-black/10 px-4 py-2 font-Manrope text-black transition-colors hover:bg-mauve/15`}>
            <span className="text-black/60">{product.id}</span>

            <span className="flex min-w-0 items-center gap-3 pr-4">
              <PlantThumb product={product} className={`size-10 ${product.visible ? "" : "opacity-50"}`} />
              <span className="min-w-0">
                <span className="block truncate font-Outfit text-lg">{product.nombre}</span>
                <ProductTags product={product} className="mt-1" />
              </span>
            </span>

            <span className="truncate pr-4 text-black/60">{product.categoria ?? "—"}</span>

            <span
              className="flex items-center gap-2"
              title={product.stockBajo ? `Avisa con ${product.stockMinimo} o menos` : undefined}>
              <span className={product.stockBajo || product.stock === 0 ? "font-medium text-cancel" : ""}>
                {product.stock}
              </span>
              {product.stock === 0 ? (
                <span className={`${pill} bg-cancel text-bg-light`}>Agotada</span>
              ) : (
                product.stockBajo && <span className={`${pill} bg-cancel/15 text-cancel`}>Stock bajo</span>
              )}
            </span>

            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{money.format(finalPrice(product))}</span>
              {product.discount > 0 && (
                <>
                  <span className="text-sm text-black/45 line-through">{money.format(product.precio)}</span>
                  <DiscountBadge discount={product.discount} size="mini" />
                </>
              )}
            </span>

            <span className="text-right">{product.ventas}</span>

            <span className="flex items-center justify-end gap-1">
              <VisibilityToggle product={product} className="size-10" />
              <Link
                to={`/admin/productos/${product.id}/editar`}
                aria-label={`Editar ${product.nombre}`}
                title="Editar producto"
                className="flex size-10 shrink-0 items-center justify-center rounded-full text-plum transition hover:bg-mauve/40">
                <Pen aria-hidden="true" className="h-5 w-5" />
              </Link>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
