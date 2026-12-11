import axios from "axios";
import { useEffect, useId, useRef, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { Search } from "../../assets/icons";
import { filterPlants } from "../../utils/productSearch";
import type { Plant } from "../mainLayout/ProductList";
import { API_BASE_URL } from "../../utils/apiBaseUrl";

export default function ProductSearch({
  expanded = false,
  focusOnOpen = false,
}: {
  expanded?: boolean;
  focusOnOpen?: boolean;
}) {
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const query = searchParams.get("q") ?? "";
  const [plants, setPlants] = useState<Plant[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    axios
      .get<Plant[]>(`${API_BASE_URL}/api/plantas/familia/AllPlants`, {
        signal: controller.signal,
      })
      .then(({ data }) => setPlants(data))
      .catch((requestError) => {
        if (!axios.isCancel(requestError)) setError(true);
      });
    return () => controller.abort();
  }, []);

  return (
    <SearchForm
      key={`${pathname}:${query}`}
      initialQuery={query}
      plants={plants}
      error={error}
      expanded={expanded}
      focusOnOpen={focusOnOpen}
    />
  );
}

function SearchForm({
  initialQuery,
  plants,
  error,
  expanded,
  focusOnOpen,
}: {
  initialQuery: string;
  plants: Plant[] | null;
  error: boolean;
  expanded: boolean;
  focusOnOpen: boolean;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState(initialQuery);
  const [isOpen, setIsOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionsId = useId();
  const suggestions = filterPlants(plants ?? [], query).slice(0, 5);
  const showSuggestions = isOpen && query.trim().length > 0;

  useEffect(() => {
    if (focusOnOpen) inputRef.current?.focus();
  }, [focusOnOpen]);

  return (
    <form
      role="search"
      className={`relative flex items-center font-Manrope w-full h-9 bg-bg-light rounded-md shadow-md xl:rounded-full xl:h-12 xl:px-4 ${expanded ? "flex-1 min-w-0 max-w-none" : "justify-self-center max-w-7/12"}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setIsOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") setIsOpen(false);
      }}
      onSubmit={(event) => {
        event.preventDefault();
        const value = query.trim();
        const search = new URLSearchParams();
        if (value) search.set("q", value);
        setIsOpen(false);
        navigate({ pathname: "/categories/Todo", search: search.toString() });
      }}>
      <input
        ref={inputRef}
        type="search"
        name="q"
        value={query}
        onFocus={() => setIsOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setIsOpen(true);
        }}
        autoComplete="off"
        aria-controls={showSuggestions ? suggestionsId : undefined}
        aria-label="Buscar plantas"
        className="min-w-0 flex-1 ml-3 text-sm focus:outline-none placeholder:text-xs placeholder:xl:text-sm  "
        placeholder="Buscar Entre Hojas"
      />
      <button
        type="submit"
        aria-label="Buscar"
        className="w-8 h-full shrink-0 bg-transparet flex justify-center items-center rounded-r-md cursor-pointer xl:rounded-r-full">
        <Search className="w-5 h-5" />
      </button>
      {showSuggestions && (
        <div
          id={suggestionsId}
          className="absolute top-full left-0 z-30 mt-1 w-full max-h-80 overflow-y-auto rounded-md border border-black/10 bg-bg-light text-black shadow-lg">
          {error ? (
            <p className="p-3 font-Manrope text-xs" role="status">
              No pudimos cargar las sugerencias. Podés intentar con Buscar.
            </p>
          ) : plants === null ? (
            <p className="p-3 font-Manrope text-xs" role="status">
              Buscando plantas...
            </p>
          ) : suggestions.length === 0 ? (
            <p className="p-3 font-Manrope text-xs" role="status">
              No encontramos plantas.
            </p>
          ) : (
            <ul aria-label="Plantas sugeridas">
              {suggestions.map((plant) => (
                <li key={plant.id}>
                  <Link
                    to={`/detalle/${plant.id}`}
                    onClick={() => setIsOpen(false)}
                    className="block px-3 py-2 font-Manrope text-sm hover:bg-bg-dark focus:bg-bg-dark focus:outline-none">
                    {[plant.family, plant.name].filter(Boolean).join(" ")}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <button
            type="submit"
            className="w-full border-t border-black/10 px-3 py-2 text-left font-Manrope text-xs text-primary-dark hover:bg-bg-dark focus:bg-bg-dark cursor-pointer">
            Ver todos los resultados
          </button>
        </div>
      )}
    </form>
  );
}
