import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { IdealGift, LeafCategory, Search, Tag } from "../../assets/icons";
import { useProducts } from "../../contexts/ProductsContext";
import { AdminListSkeleton, Notice } from "../../Components/common";
import {
  MobileProducts,
  ProductTable,
  StockTable,
  ViewTabs,
  draftSummary,
  useLowStockFilter,
  useProductsView,
  useStockDraft,
} from "../../Components/products";
import { useIsDesktop } from "../../hooks/useMediaQuery";

export default function Products() {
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

  const chip =
    "flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border px-4 font-Outfit text-base transition";

  return (
    <main className="flex h-svh w-full flex-col gap-6 overflow-hidden bg-bg-dark px-4 pt-6">
      <div className="flex items-center gap-4">
        <ViewTabs view={view} onChange={setView} />

        <label className="relative flex w-full max-w-sm items-center">
          <span className="sr-only">Buscar productos</span>
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 h-5 w-5 text-plum" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar productos"
            className="h-12 w-full rounded-xl border border-black/20 bg-bg-light pl-12 pr-4 font-Manrope text-base text-black placeholder:text-black/50 focus:outline-none focus:ring-2 focus:ring-plum/30"
          />
        </label>

        <button
          type="button"
          aria-pressed={onlyLowStock}
          onClick={() => setOnlyLowStock(!onlyLowStock)}
          className={`${chip} border-cancel text-cancel ${onlyLowStock ? "bg-cancel/15" : "hover:bg-cancel/10"}`}>
          Stock bajo
          <span className="min-w-6 rounded-full bg-cancel px-2 text-center font-Manrope text-xs leading-5 text-bg-light">
            {lowStockCount}
          </span>
        </button>

        {view === "lista" ? (
          <div className="ml-auto flex items-center gap-4">
            <Link to="/admin/ofertas" className={`${chip} border-plum text-plum hover:bg-mauve/40`}>
              <Tag aria-hidden="true" className="h-5 w-5" />
              Ofertas
            </Link>
            <Link to="/admin/combos" className={`${chip} border-plum text-plum hover:bg-mauve/40`}>
              <IdealGift aria-hidden="true" className="h-5 w-5" />
              Combos
            </Link>
            <Link to="/admin/familias" className={`${chip} border-plum text-plum hover:bg-mauve/40`}>
              <LeafCategory aria-hidden="true" className="h-5 w-5" />
              Familias
            </Link>
          </div>
        ) : (
          <div className="ml-auto flex items-center gap-4">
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
          </div>
        )}
      </div>

      <div className="flex min-h-0 w-full flex-1 flex-col pb-6">
        {isLoading && <AdminListSkeleton label="Cargando productos..." rows={8} card={false} />}
        {error && <Notice className="my-6">{error}</Notice>}
        {!isLoading &&
          !error &&
          (filteredProducts.length === 0 ? (
            <p className="py-6 text-center font-Manrope text-black/60">
              {onlyLowStock && lowStockCount === 0 ? "Ningún producto tiene stock bajo." : "No hay productos para mostrar."}
            </p>
          ) : view === "stock" ? (
            <StockTable products={filteredProducts} draft={draft} />
          ) : (
            <ProductTable products={filteredProducts} />
          ))}
      </div>
    </main>
  );
}
