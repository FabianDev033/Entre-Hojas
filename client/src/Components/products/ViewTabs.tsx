import type { ProductsView } from "./useProductsView";

const tabs: { id: ProductsView; label: string }[] = [
  { id: "lista", label: "Lista" },
  { id: "stock", label: "Stock" },
];

/** Selector Lista / Stock de Productos. */
export default function ViewTabs({
  view,
  onChange,
  className = "",
}: {
  view: ProductsView;
  onChange: (view: ProductsView) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label="Vista" className={`flex shrink-0 gap-1 rounded-full bg-bg-light p-1 shadow-sm ${className}`}>
      {tabs.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={view === id}
          onClick={() => onChange(id)}
          className={`h-10 cursor-pointer rounded-full px-4 font-Outfit text-base text-black transition ${view === id ? "bg-mauve" : "hover:bg-mauve/40"}`}>
          {label}
        </button>
      ))}
    </div>
  );
}
