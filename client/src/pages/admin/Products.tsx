import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { offerTitle } from "../../utils/offers";
import { Gear, Search, Tag } from "../../assets/icons";
import { useProducts } from "../../contexts/ProductsContext";
import { AdminListSkeleton, DiscountBadge, Notice } from "../../Components/common";
import {
  MobileProducts,
  StockTable,
  ViewTabs,
  VisibilityToggle,
  draftSummary,
  useLowStockFilter,
  useProductsView,
  useStockDraft,
} from "../../Components/products";
import { useIsDesktop } from "../../hooks/useMediaQuery";

export default function Products() {
  const navigate = useNavigate();
  const [view, setView] = useProductsView();
  const [search, setSearch] = useState("");
  const { products, isLoading, error } = useProducts();
  const isDesktop = useIsDesktop();
  const [onlyLowStock, setOnlyLowStock] = useLowStockFilter();
  // Vive acá y no en la tabla para que pasar a Lista y volver no pierda lo cargado.
  const draft = useStockDraft();
  const lowStockCount = products.filter((product) => product.stockBajo).length;

  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("es");
    const shown = onlyLowStock ? products.filter((product) => product.stockBajo) : products;
    if (!normalizedSearch) return shown;
    return shown.filter((product) =>
      `${product.id} ${product.nombre} ${product.categoria ?? ""}`
        .toLocaleLowerCase("es")
        .includes(normalizedSearch),
    );
  }, [products, search, onlyLowStock]);

  if (!isDesktop) return <MobileProducts draft={draft} />;

  const gridColumns = "grid-cols-[0.5fr_1fr_1fr_0.8fr_1.5fr_0.8fr]";

  return (
    <main className="h-svh w-full bg-bg-dark flex flex-col gap-10 items-center overflow-hidden">
      <div className={`mt-3 gap-8 flex items-center justify-center ${view === "stock" ? "" : "mr-60"}`}>
        <ViewTabs view={view} onChange={setView} />

        <Link to="/admin/ofertas" aria-label="Ver ofertas" title="Ofertas">
          <Tag aria-hidden="true" className="w-8 aspect-square text-black" />
        </Link>

        <div className="relative z-10 justify-self-center flex items-center py-2 px-4 bg-bg-light rounded-sm shadow-md border border-alt-dark">
          <input
            className="text-sm font-Manrope focus:outline-none"
            placeholder="Buscar productos"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="w-full h-full bg-transparent flex justify-center items-center rounded-r-md">
            <Search className="w-6 h-6 text-black" />
          </div>
        </div>

        <button
          type="button"
          aria-pressed={onlyLowStock}
          onClick={() => setOnlyLowStock(!onlyLowStock)}
          className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-sm border border-cancel px-4 py-2 font-Outfit text-sm text-cancel shadow-md transition cursor-pointer ${onlyLowStock ? "bg-cancel/15" : "bg-bg-light hover:bg-cancel/10"}`}>
          Stock bajo
          <span className="min-w-6 rounded-full bg-cancel px-2 text-center font-Manrope text-xs leading-5 text-white">
            {lowStockCount}
          </span>
        </button>

        {view === "stock" && (
          <>
            <button
              type="button"
              onClick={draft.discard}
              disabled={draft.count === 0 || draft.isSaving}
              className="h-10 shrink-0 cursor-pointer whitespace-nowrap rounded-lg border border-black/20 px-4 font-Outfit text-base text-black transition hover:bg-mauve/40 disabled:cursor-default disabled:opacity-40">
              Descartar
            </button>
            <button
              type="button"
              onClick={() => void draft.save()}
              disabled={draft.count === 0 || draft.isSaving}
              title={draft.count > 0 ? draftSummary(draft) : undefined}
              className="h-10 shrink-0 cursor-pointer whitespace-nowrap rounded-lg bg-primary-dark px-4 font-Outfit text-base text-bg-light transition hover:bg-primary-darkest disabled:cursor-default disabled:opacity-40">
              {draft.isSaving
                ? "Guardando..."
                : draft.count === 0
                  ? "Guardar"
                  : `Guardar ${draft.count} ${draft.count === 1 ? "cambio" : "cambios"}`}
            </button>
          </>
        )}
      </div>

      {view === "stock" ? (
        <div className="flex min-h-0 w-full flex-1 flex-col gap-4 px-4 pb-6">
          {isLoading && <AdminListSkeleton label="Cargando productos..." rows={8} card={false} />}
          {error && <Notice className="my-6">{error}</Notice>}
          {!isLoading && !error && (
            filteredProducts.length > 0 ? (
              <StockTable products={filteredProducts} draft={draft} />
            ) : (
              <p className="py-6 text-center font-Manrope">
                {onlyLowStock && lowStockCount === 0 ? "Ningún producto tiene stock bajo." : "No hay productos para mostrar."}
              </p>
            )
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center w-full h-full px-4 min-h-0">
          <div
            className={`w-full min-h-10 rounded-md bg-bg-light shadow-md grid ${gridColumns} place-items-center font-Outfit font-normal text-md text-black`}>
            <span className="w-full text-center">ID</span>
            <span className="w-full text-center">Nombre</span>
            <span className="w-full text-center">Categoria</span>
            <span className="w-full text-center">Stock</span>
            <span className="w-full text-center">Precio</span>
            <span className="w-full text-center">Ventas</span>
          </div>

          {isLoading && (
            <AdminListSkeleton label="Cargando productos..." rows={8} card={false} className="pt-4" />
          )}
          {error && (
            <Notice className="my-6">{error}</Notice>
          )}

          <div className="w-full h-full min-h-0 overflow-y-auto flex flex-col pt-4 gap-4 items-center justify-start pb-10">
            {!isLoading &&
              !error &&
              filteredProducts.map((product) => (
                  <div
                    key={product.id}
                    className={`w-full min-h-14 grid ${gridColumns} place-items-center border-b border-black/15 font-Manrope relative text-md text-black`}>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/productos/${product.id}/editar`)}
                        aria-label={`Editar ${product.nombre}`}
                        title="Editar producto"
                        className="text-black/80 cursor-pointer absolute left-5">
                        <Gear className="w-4 h-4" />
                      </button>
                      <span>{product.id}</span>
                    </div>
                    <span className="flex items-center gap-2">
                      <span className="text-center">
                        {product.nombre}
                        {product.oferta && (
                          <span className={`block text-xs ${product.oferta.disponible ? "text-primary-dark" : "text-black/50"}`}>
                            Oferta {offerTitle(product.oferta)}
                          </span>
                        )}
                        {!product.visible && <span className="block text-xs text-cancel">Oculto en la tienda</span>}
                        {!product.habilitado && <span className="block text-xs text-cancel">Deshabilitado</span>}
                      </span>
                      <VisibilityToggle product={product} className="h-8 w-8" />
                    </span>
                    <span className="text-center">
                      {product.categoria ?? "—"}
                    </span>
                    <span
                      className={product.stockBajo ? "flex flex-col items-center font-medium text-cancel" : undefined}
                      title={product.stockBajo ? `Avisa con ${product.stockMinimo} o menos` : undefined}>
                      {product.stock}
                      {product.stockBajo && <span className="text-xs font-normal">Stock bajo</span>}
                    </span>
                    <span className="flex gap-4 items-center leading-tight text-md">
                      <span>
                        $
                        {(
                          product.precio *
                          (1 - Math.max(0, product.discount) / 100)
                        ).toLocaleString("es-AR")}
                      </span>
                      {product.discount > 0 && (
                        <>
                          <span className="text-black/45 line-through">
                            ${product.precio.toLocaleString("es-AR")}
                          </span>
                          <DiscountBadge
                            discount={product.discount}
                            size="mini"
                          />
                        </>
                      )}
                    </span>
                    <span>{product.ventas}</span>
                  </div>
                ))}
          </div>

          {!isLoading && !error && filteredProducts.length === 0 && (
            <p className="py-6 font-Manrope">
              {onlyLowStock && lowStockCount === 0 ? "Ningún producto tiene stock bajo." : "No hay productos para mostrar."}
            </p>
          )}
        </div>
      )}
    </main>
  );
}
