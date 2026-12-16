import { cityFilters, type CityFilter } from "./orderMeta";

type CityChipsProps = {
  value: CityFilter;
  onChange: (city: CityFilter) => void;
  counts: Record<CityFilter, number>;
};

/** Filtro Todas · VM · San Luis, con cuántas órdenes hay en cada una. */
export default function CityChips({ value, onChange, counts }: CityChipsProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Ciudad"
      className="flex h-10 w-fit shrink-0 items-center gap-1 rounded-full border border-black/20 bg-bg-light p-1 font-Manrope text-sm text-black">
      {cityFilters.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          onClick={() => onChange(id)}
          className={`flex h-8 cursor-pointer items-center gap-2 rounded-full px-3 transition focus-visible:outline-2 focus-visible:outline-plum ${
            value === id ? "bg-mauve" : "hover:bg-black/5"
          }`}>
          {label}
          <span className="text-black/60">{counts[id]}</span>
        </button>
      ))}
    </div>
  );
}
