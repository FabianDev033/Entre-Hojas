import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../../contexts/CartContext";
import { Arrow, CartLine, Close, Search, Share } from "../../assets/icons";
import { useGoBack } from "../../hooks/useGoBack";
import ProductSearch from "./ProductSearch";

interface DetailHeaderProps {
  /** Lo que se está viendo; vacío mientras carga. */
  title?: string;
  shareLabel: string;
  onShare: () => void;
  /** La foto de arriba: mientras se ve, los botones flotan sobre ella. */
  photo: HTMLElement | null;
  /** El título grande de la página: recién cuando queda atrás aparece el del header, para no repetirlo. */
  heading: HTMLElement | null;
  /** Agrega el buscador. */
  searchable?: boolean;
  /** Agrega el carrito con su contador, para las fichas que no muestran el menú flotante. */
  showCart?: boolean;
}

/**
 * Header de las fichas en celu y tablet. Sobre la foto son solo botones
 * redondos; cuando la foto queda atrás pasa a ser una barra, y cuando también
 * queda atrás el título grande muestra el nombre, para no perder de vista qué
 * se está mirando.
 */
export default function DetailHeader({ title, shareLabel, onShare, photo, heading, searchable = false, showCart = false }: DetailHeaderProps) {
  const goBack = useGoBack();
  const { totalItems } = useCart();
  const isPastPhoto = useIsPastHeader(photo);
  const isPastHeading = useIsPastHeader(heading);
  const [showSearch, setShowSearch] = useState(false);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const wasSearchOpen = useRef(false);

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
      className="fixed inset-x-0 top-0 z-30 flex h-14 items-center gap-2 px-3 sm:px-6 lg:hidden"
      onBlur={(event) => {
        const nextFocus = event.relatedTarget;
        if (showSearch && (!(nextFocus instanceof Node) || !event.currentTarget.contains(nextFocus))) {
          setShowSearch(false);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") setShowSearch(false);
      }}>
      {/* El fondo sube desde abajo, como si el contenido que llega al header lo terminara de llenar. Al volver se
          desvanece entero: si bajara, quedaría una franja cruzando la foto. */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 -z-10 origin-bottom bg-bg-light shadow-[0_1px_6px_rgba(0,0,0,0.12)] ease-out ${
          isBar
            ? "transition-[scale] duration-200"
            : "scale-y-0 opacity-0 transition-[opacity,scale] [transition-delay:0ms,200ms] [transition-duration:200ms,0ms]"
        }`}
      />
      <RoundButton label="Volver" floating={!isBar} onClick={goBack}>
        <Arrow className="h-4 w-4" />
      </RoundButton>

      <div
        aria-hidden="true"
        className={`min-w-0 flex-1 transition-[opacity,translate] duration-200 ease-out ${
          isPastHeading && !showSearch ? "" : "translate-y-3 opacity-0"
        }`}>
        <p className="truncate font-Outfit text-base leading-6 text-black">{title}</p>
      </div>

      {searchable && (
        <div
          className={`absolute inset-y-0 left-14 right-3 z-10 flex items-center gap-2 origin-right transition-[opacity,scale] duration-200 ease-out sm:left-18 sm:right-6 ${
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
            {/* El trazo extra lo empareja con los otros dos íconos. */}
            <Search className="h-4 w-4 overflow-visible" stroke="currentColor" strokeWidth={0.35} />
          </RoundButton>
        )}
        {showCart && (
          <Link
            to="/cart"
            aria-label={totalItems > 0 ? `Carrito, ${totalItems} ${totalItems === 1 ? "producto" : "productos"}` : "Carrito"}
            className={`relative ${roundClass(!isBar)}`}>
            <CartLine className="size-5" />
            {totalItems > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-dark px-1 font-Manrope text-xs font-medium text-white">
                {totalItems}
              </span>
            )}
          </Link>
        )}
        <RoundButton label={shareLabel} floating={!isBar} disabled={!title} onClick={onShare}>
          <Share className="h-4 w-4" />
        </RoundButton>
      </div>
    </header>
  );
}

/** Si un elemento ya subió hasta quedar detrás del header. */
function useIsPastHeader(element: HTMLElement | null) {
  const [isPast, setIsPast] = useState(false);

  useEffect(() => {
    if (!element) return;
    // Arriba, el alto del header (h-14). Abajo, de sobra: lo que todavía no entró en pantalla no quedó atrás.
    const observer = new IntersectionObserver(([entry]) => setIsPast(!entry.isIntersecting), {
      rootMargin: "-56px 0px 10000px 0px",
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      setIsPast(false);
    };
  }, [element]);

  return isPast;
}

const roundClass = (floating: boolean) =>
  `flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-black transition-[background-color,box-shadow] duration-200 ease-out active:bg-bg-darker/60 disabled:cursor-default ${
    floating ? "bg-bg-light/90 shadow-[0_1px_4px_rgba(0,0,0,0.18)]" : ""
  }`;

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
      className={roundClass(floating)}>
      {children}
    </button>
  );
}
