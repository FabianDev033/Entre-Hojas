import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Arrow, Close, Search, Share } from "../../assets/icons";
import ProductSearch from "./ProductSearch";

interface DetailHeaderProps {
  /** Lo que se está viendo; vacío mientras carga. */
  title?: string;
  price?: string;
  shareLabel: string;
  onShare: () => void;
  /** La foto de arriba: mientras se ve, los botones flotan sobre ella. */
  photo: HTMLElement | null;
  /** Agrega el buscador. */
  searchable?: boolean;
}

/**
 * Header de las fichas en celu y tablet. Sobre la foto son solo botones
 * redondos; cuando la foto queda atrás pasa a ser una barra con el nombre y el
 * precio, para no perder de vista qué se está comprando.
 */
export default function DetailHeader({ title, price, shareLabel, onShare, photo, searchable = false }: DetailHeaderProps) {
  const navigate = useNavigate();
  const [isPastPhoto, setIsPastPhoto] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const wasSearchOpen = useRef(false);

  useEffect(() => {
    if (!photo) return;
    // El margen es el alto del header (h-14).
    const observer = new IntersectionObserver(([entry]) => setIsPastPhoto(!entry.isIntersecting), {
      rootMargin: "-56px 0px 0px 0px",
    });
    observer.observe(photo);
    return () => {
      observer.disconnect();
      setIsPastPhoto(false);
    };
  }, [photo]);

  useEffect(() => {
    if (showSearch) {
      wasSearchOpen.current = true;
    } else if (wasSearchOpen.current) {
      searchButtonRef.current?.focus();
      wasSearchOpen.current = false;
    }
  }, [showSearch]);

  const isBar = isPastPhoto || showSearch;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-20 flex h-14 items-center gap-2 px-3 transition-[background-color,box-shadow] duration-200 ease-out sm:px-6 lg:hidden ${
        isBar ? "bg-bg-light shadow-[0_1px_6px_rgba(0,0,0,0.12)]" : ""
      }`}
      onBlur={(event) => {
        const nextFocus = event.relatedTarget;
        if (showSearch && (!(nextFocus instanceof Node) || !event.currentTarget.contains(nextFocus))) {
          setShowSearch(false);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") setShowSearch(false);
      }}>
      <RoundButton label="Volver" floating={!isBar} onClick={() => navigate(-1)}>
        <Arrow className="h-4 w-4" />
      </RoundButton>

      <div
        aria-hidden="true"
        className={`min-w-0 flex-1 transition-[opacity,transform] duration-200 ease-out ${
          isPastPhoto && !showSearch ? "opacity-100" : "translate-y-1 opacity-0"
        }`}>
        <p className="truncate font-Outfit text-base leading-5 text-black">{title}</p>
        <p className="font-Manrope text-xs leading-4 text-black/60">{price}</p>
      </div>

      {searchable && (
        <div
          className={`absolute inset-y-0 left-14 right-3 z-10 flex items-center gap-2 origin-right transition-[opacity,transform] duration-200 ease-out sm:left-18 sm:right-6 ${
            showSearch ? "scale-x-100 opacity-100" : "pointer-events-none scale-x-95 opacity-0"
          }`}
          inert={!showSearch}>
          <ProductSearch expanded focusOnOpen={showSearch} />
          <RoundButton label="Cerrar buscador" onClick={() => setShowSearch(false)}>
            <Close className="h-4 w-4" />
          </RoundButton>
        </div>
      )}

      <div
        className={`flex items-center gap-2 transition-opacity duration-200 ease-out ${showSearch ? "opacity-0" : ""}`}
        inert={showSearch}>
        {searchable && (
          <RoundButton
            ref={searchButtonRef}
            label="Abrir buscador"
            aria-expanded={showSearch}
            floating={!isBar}
            onClick={() => setShowSearch(true)}>
            <Search className="h-4 w-4" />
          </RoundButton>
        )}
        <RoundButton label={shareLabel} floating={!isBar} disabled={!title} onClick={onShare}>
          <Share className="h-4 w-4" />
        </RoundButton>
      </div>
    </header>
  );
}

interface RoundButtonProps extends React.ComponentProps<"button"> {
  label: string;
  /** Sobre la foto lleva fondo propio para que el ícono se lea siempre. */
  floating?: boolean;
  children: ReactNode;
}

function RoundButton({ label, floating = false, children, ...props }: RoundButtonProps) {
  return (
    <button
      {...props}
      type="button"
      aria-label={label}
      className={`flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-black transition-[background-color,box-shadow] duration-200 ease-out active:bg-bg-darker/60 disabled:cursor-default ${
        floating ? "bg-bg-light/90 shadow-[0_1px_4px_rgba(0,0,0,0.18)]" : ""
      }`}>
      {children}
    </button>
  );
}
