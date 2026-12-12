import { useMemo, useState } from "react";
import { AdminListSkeleton } from "../common";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { Add, LeafCategory, List, Pen, Search, Subtract, Tag } from "../../assets/icons";
import { offerTitle } from "../../utils/offers";
import { Logo } from "../../assets/images";
import { useProducts, type Product } from "../../contexts/ProductsContext";
import VisibilityToggle from "./VisibilityToggle";
import { useLowStockFilter } from "./useLowStockFilter";
import Notice from "../common/Notice";
import StockList from "./StockList";
import ViewTabs from "./ViewTabs";
import { useProductsView } from "./useProductsView";
import type { StockDraft } from "./stock";

const money = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

type Sort = "id" | "nombre" | "stock" | "ventas";
const sorts: { id: Sort; label: string }[] = [
  { id: "id", label: "Por ID" },
  { id: "nombre", label: "Por nombre" },
  { id: "stock", label: "Menos stock primero" },
  { id: "ventas", label: "Más vendidos primero" },
];

const compare: Record<Sort, (a: Product, b: Product) => number> = {
  id: (a, b) => a.id - b.id,
  nombre: (a, b) => a.nombre.localeCompare(b.nombre, "es"),
  stock: (a, b) => a.stock - b.stock,
  ventas: (a, b) => b.ventas - a.ventas,
};

const finalPrice = (product: Product) =>
  product.precio - product.precio * (product.discount / 100);

const roundButton =
  "flex h-16 w-16 cursor-pointer items-center justify-center rounded-full border border-plum text-plum transition hover:bg-mauve/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum disabled:opacity-40";

/** Editor rápido para sumar stock a un producto. */
function StockEditor({ product, onClose }: { product: Product; onClose: () => void }) {
  const { addStock } = useProducts();
  const [amount, setAmount] = useState(1);
  const [isSaving, setIsSaving] = useState(false);

  const confirm = async () => {
    setIsSaving(true);
    try {
      await addStock(product.id, amount);
      toast.success(`Stock de ${product.nombre} actualizado.`);
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo actualizar el stock.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl bg-bg-light p-4 shadow-md">
      <div className="grid grid-cols-[2rem_1fr_auto] gap-x-4 gap-y-2">
        <span className="row-span-2 self-center font-Manrope text-base text-black/80">{product.id}</span>
        <span className="font-Outfit text-xl text-black">{product.nombre}</span>
        <span className="text-right font-Manrope text-xl text-black">{product.stock}</span>
        <span className="font-Manrope text-base text-black/80">{product.categoria ?? "Sin categoría"}</span>
        <span className="text-right font-Manrope text-base text-black/60">stock</span>
      </div>

      <div className="flex items-center justify-center gap-8">
        <button
          type="button"
          aria-label="Restar uno"
          disabled={amount <= 1}
          onClick={() => setAmount((value) => Math.max(1, value - 1))}
          className={roundButton}>
          <Subtract aria-hidden="true" className="h-6 w-6" />
        </button>
        <output aria-live="polite" className="w-16 text-center font-Manrope text-5xl text-black">
          {amount}
        </output>
        <button
          type="button"
          aria-label="Sumar uno"
          onClick={() => setAmount((value) => value + 1)}
          className={roundButton}>
          <Add aria-hidden="true" className="h-6 w-6" />
        </button>
      </div>

      <p className="text-center font-Manrope text-base text-black/80">
        Stock actualizado <span className="ml-4 text-3xl text-black">{product.stock + amount}</span>
      </p>

      <div className="grid grid-cols-2 gap-4">
        <button
          type="button"
          onClick={onClose}
          className="h-12 cursor-pointer rounded-lg border border-primary-dark font-Outfit text-xl text-primary-dark transition hover:bg-primary/20">
          Cancelar
        </button>
        <button
          type="button"
          onClick={confirm}
          disabled={isSaving}
          className="h-12 cursor-pointer rounded-lg bg-primary-dark font-Outfit text-xl text-bg-light transition hover:bg-primary-darkest disabled:opacity-60">
          {isSaving ? "Guardando..." : "Confirmar"}
        </button>
      </div>
    </div>
  );
}

/** Productos del panel en celular y tablet: lista con filtro por categoría y stock rápido. */
export default function MobileProducts({ draft }: { draft: StockDraft }) {
  const { products, isLoading, error } = useProducts();
  const [view, setView] = useProductsView();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("id");
  const [showSort, setShowSort] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [onlyLowStock, setOnlyLowStock] = useLowStockFilter();
  const lowStockCount = products.filter((product) => product.stockBajo).length;

  const categories = useMemo(
    () =>
      [...new Set(products.map((product) => product.categoria).filter(Boolean))].sort() as string[],
    [products],
  );

  const visible = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es");
    return products
      .filter((product) => !onlyLowStock || product.stockBajo)
      .filter((product) => !category || product.categoria === category)
      .filter(
        (product) =>
          !query ||
          `${product.id} ${product.nombre} ${product.categoria ?? ""}`
            .toLocaleLowerCase("es")
            .includes(query),
      )
      .sort(compare[sort]);
  }, [products, search, category, sort, onlyLowStock]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pt-4 sm:px-6">
      <header className="flex items-center gap-4">
        <Link to="/admin" aria-label="Ir al inicio del panel" className="shrink-0">
          <img src={Logo} alt="" className="size-12 min-[400px]:size-16" />
        </Link>
        <label className="relative flex min-w-0 flex-1 items-center">
          <span className="sr-only">Buscar productos</span>
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 h-5 w-5 text-plum" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar productos"
            className="h-12 w-full rounded-xl border border-black/40 bg-bg-light pl-12 pr-4 font-Manrope text-base text-black placeholder:text-black/50 focus:outline-none focus:ring-2 focus:ring-plum/30"
          />
        </label>
        <div className={`relative ${view === "stock" ? "hidden" : ""}`}>
          <button
            type="button"
            aria-label="Ordenar"
            aria-expanded={showSort}
            onClick={() => setShowSort((value) => !value)}
            className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-xl border border-black/40 text-black transition hover:bg-mauve/40">
            <List aria-hidden="true" className="h-5 w-5" />
          </button>
          {showSort && (
            <ul className="absolute right-0 top-full z-20 mt-2 w-56 rounded-xl bg-bg-light p-2 shadow-md">
              {sorts.map(({ id, label }) => (
                <li key={id}>
                  <button
                    type="button"
                    aria-pressed={sort === id}
                    onClick={() => {
                      setSort(id);
                      setShowSort(false);
                    }}
                    className={`h-10 w-full cursor-pointer rounded-lg px-4 text-left font-Manrope text-sm ${sort === id ? "bg-mauve" : "hover:bg-mauve/40"}`}>
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </header>

      <div className="scrollbar-none -mx-4 flex gap-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ViewTabs view={view} onChange={setView} className="h-12" />
        <button
          type="button"
          aria-pressed={onlyLowStock}
          onClick={() => setOnlyLowStock(!onlyLowStock)}
          className={`flex h-12 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-cancel px-6 font-Outfit text-lg text-cancel transition ${onlyLowStock ? "bg-cancel/15" : "hover:bg-cancel/10"}`}>
          Stock bajo
          <span className="min-w-6 rounded-full bg-cancel px-2 text-center font-Manrope text-sm text-white">
            {lowStockCount}
          </span>
        </button>
        {view === "lista" && (
          <>
          <Link
            to="/admin/ofertas"
            className="flex h-12 shrink-0 items-center gap-2 rounded-full border border-plum px-6 font-Outfit text-lg text-plum transition hover:bg-mauve/40">
            <Tag aria-hidden="true" className="h-5 w-5" />
            Ofertas
          </Link>
          <Link
            to="/admin/familias"
            className="flex h-12 shrink-0 items-center gap-2 rounded-full border border-plum px-6 font-Outfit text-lg text-plum transition hover:bg-mauve/40">
            <LeafCategory aria-hidden="true" className="h-5 w-5" />
            Familias
          </Link>
          </>
        )}
        {[null, ...categories].map((value) => (
          <button
            key={value ?? "todos"}
            type="button"
            aria-pressed={category === value}
            onClick={() => setCategory(value)}
            className={`h-12 shrink-0 cursor-pointer rounded-full border border-black/60 px-6 font-Outfit text-lg text-black transition ${category === value ? "bg-mauve" : ""}`}>
            {value ?? "Todos"}
          </button>
        ))}
      </div>

      {isLoading && <AdminListSkeleton label="Cargando productos..." rows={6} card={false} />}
      {error && <Notice>{error}</Notice>}

      {view === "stock" && visible.length > 0 ? (
        <StockList products={visible} draft={draft} />
      ) : (
        <ul className="flex flex-col">
          {visible.map((product) =>
            editingId === product.id ? (
              <li key={product.id} className="animate-expand py-2">
                <StockEditor product={product} onClose={() => setEditingId(null)} />
              </li>
            ) : (
              <li key={product.id} className="flex items-center gap-1 border-b border-black/30">
                <button
                  type="button"
                  onClick={() => setEditingId(product.id)}
                  aria-label={`Sumar stock a ${product.nombre}`}
                  className="grid min-w-0 flex-1 cursor-pointer grid-cols-[1.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 py-4 text-left min-[400px]:grid-cols-[2rem_minmax(0,1fr)_auto] min-[400px]:gap-x-4">
                  <span className="row-span-3 font-Manrope text-base text-black/80 min-[400px]:row-span-2">{product.id}</span>
                  <span className="truncate font-Outfit text-lg text-black min-[400px]:text-xl">{product.nombre}</span>
                  {/* Debajo de 400px el precio va en su propia línea, bajo el nombre, para que el nombre no quede en una letra. */}
                  <span className="flex items-baseline gap-2 whitespace-nowrap font-Manrope text-lg text-black min-[400px]:block min-[400px]:text-right min-[400px]:text-xl">
                    {money.format(finalPrice(product))}
                    {product.discount > 0 && (
                      <span className="text-sm text-black/50 line-through min-[400px]:hidden">
                        {money.format(product.precio)}
                      </span>
                    )}
                  </span>
                  <span className={`flex min-w-0 flex-wrap items-center gap-x-2 font-Manrope text-sm text-black/80 ${product.discount > 0 ? "" : "min-[400px]:col-span-2"}`}>
                    <span>
                      {product.categoria ?? "Sin categoría"} ·{" "}
                      <span className={product.stockBajo ? "font-medium text-cancel" : undefined}>
                        Stock {product.stock}
                      </span>{" "}
                      · {product.ventas} ventas
                    </span>
                    {product.stockBajo && <span className="text-cancel">Stock bajo</span>}
                    {product.oferta && (
                      <span className={product.oferta.disponible ? "text-primary-dark" : "text-black/50"}>
                        Oferta {offerTitle(product.oferta)}
                      </span>
                    )}
                    {!product.visible && <span className="text-cancel">Oculto</span>}
                    {!product.habilitado && <span className="text-cancel">Deshabilitado</span>}
                  </span>
                  {product.discount > 0 && (
                    <span className="hidden self-start whitespace-nowrap text-right font-Manrope min-[400px]:block text-base text-black/50 line-through">
                      {money.format(product.precio)}
                    </span>
                  )}
                </button>
                <VisibilityToggle product={product} className="size-10 min-[400px]:size-12" />
                <Link
                  to={`/admin/productos/${product.id}/editar`}
                  aria-label={`Editar ${product.nombre}`}
                  className="flex size-10 shrink-0 items-center justify-center rounded-full text-plum transition hover:bg-mauve/40 min-[400px]:size-12">
                  <Pen aria-hidden="true" className="h-5 w-5" />
                </Link>
              </li>
            ),
          )}
          {!isLoading && visible.length === 0 && (
            <li className="py-8 text-center font-Manrope text-black/60">
              {onlyLowStock && lowStockCount === 0 ? "Ningún producto tiene stock bajo." : "No encontramos productos."}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
