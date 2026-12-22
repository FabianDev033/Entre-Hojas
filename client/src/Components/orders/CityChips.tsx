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
      className="flex w-fit shrink-0 items-center gap-4 font-Manrope text-sm">
      {cityFilters.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          onClick={() => onChange(id)}
          className={`flex h-8 cursor-pointer items-center gap-1 border-b-2 transition focus-visible:outline-2 focus-visible:outline-plum ${
            value === id ? "border-plum text-black" : "border-transparent text-black/50 hover:text-black/80"
          }`}>
          {label}
          <span className="text-xs opacity-70">{counts[id]}</span>
        </button>
      ))}
    </div>
  );
}
