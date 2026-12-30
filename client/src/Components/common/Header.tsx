import { Search, Arrow, Share } from "../../assets/icons";
import { Logo } from "../../assets/images";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import ProductSearch from "./ProductSearch";
import { useGoBack } from "../../hooks/useGoBack";
import { useCart } from "../../contexts/CartContext";
import { leafBackgroundFor } from "../../utils/leafBackground";

type HeaderConfig = {
  showBackButton: boolean;
  showShadow: boolean;
  showSearch: boolean;
  showSearchIcon: boolean;
  showShare: boolean;
  title?: "Carrito" | "Finaliza tu orden" | "Entre Hojas";
  /** Oculta el header en mobile/tablet (la página tiene su propio header) y lo muestra solo en desktop. */
  desktopOnly?: boolean;
};

const defaultHeader: HeaderConfig = {
  showBackButton: false,
  showShadow: false,
  showSearch: true,
  showSearchIcon: false,
  showShare: false,
};

function getHeaderConfig(pathname: string): HeaderConfig | null {
  if (pathname.startsWith("/detalle/") || pathname.startsWith("/combo/")) {
    return { ...defaultHeader, desktopOnly: true };
  }

  if (pathname === "/checkout") {
    return {
      showBackButton: true,
      showShadow: true,
      showSearch: false,
      showSearchIcon: false,
      showShare: false,
      title: "Finaliza tu orden",
    };
  }

  if (pathname === "/cart") {
    return {
      showBackButton: true,
      showShadow: false,
      showSearch: false,
      showSearchIcon: false,
      showShare: false,
      title: "Carrito",
    };
  }

  if (pathname === "/categories" || pathname.startsWith("/categories/")) {
    return { ...defaultHeader, showBackButton: true, showShadow: true };
  }

  if (pathname.startsWith("/orden/")) {
    return {
      showBackButton: true,
      showShadow: false,
      showSearch: false,
      showSearchIcon: false,
      showShare: false,
      title: "Entre Hojas",
    };
  }

  if (pathname === "/about") {
    return { ...defaultHeader, showSearch: false, desktopOnly: true };
  }
  return defaultHeader;
}

export default function Header() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const goBack = useGoBack();
  const { totalItems } = useCart();
  const header = getHeaderConfig(pathname);

  if (!header) return null;

  const isCheckout = header.title === "Finaliza tu orden";
  const isOrder = header.title === "Entre Hojas";
  const isHome = pathname === "/";
  // Con el fondo de hojas detrás, el header va transparente y sin sombra.
  const leafBackground = isHome ? "all" : leafBackgroundFor(pathname);
  const showDesktopNavigation = !isCheckout && !isOrder;
  // En el inicio, el logo es el acceso escondido al panel de admin.
  const logoTarget = isHome ? "/admin" : "/";
  const handleHomeNavigate = () => navigate(logoTarget);

  return (
    <div
      className={`
        ${isCheckout ? "absolute inset-x-0 top-0 z-30 flex items-start px-4 pt-4" : "relative z-20 grid w-full min-h-12 grid-cols-[auto_minmax(0,1fr)_auto] items-center px-3 py-2 pt-2 sm:px-6 lg:min-h-20 lg:grid-cols-[auto_minmax(0,1fr)_minmax(13rem,20rem)] lg:gap-6 lg:px-8 lg:py-4 xl:gap-8 xl:px-10"}
        ${header.desktopOnly ? "hidden lg:grid" : ""}
        ${header.showShadow && !leafBackground && !isCheckout ? "shadow-md border-b border-black/30" : ""}
        ${isCheckout || leafBackground === "all" ? "bg-transparent" : leafBackground === "desktop" ? "bg-primary lg:bg-transparent" : "bg-primary"}
      `}>
      <div
        className={`flex items-center ${showDesktopNavigation ? "lg:hidden" : ""}`}>
        {header.showBackButton ? (
          <button
            type="button"
            aria-label="Volver"
            className={`
            flex items-center gap-4 rounded-full
            ${isCheckout ? "h-10 w-10 shrink-0 justify-center bg-bg-light shadow-md" : "h-10"}
            ${isOrder ? "w-full px-3 py-2 justify-center bg-[#fff]" : ""}
          `}
            onClick={goBack}>
            <Arrow className="size-5 text-primary-darkest" />

            {header.title === "Carrito" && (
              <div className="font-Outfit font-normal text-black text-lg">
                Carrito
              </div>
            )}
          </button>
        ) : (
          <button
            type="button"
            aria-label="Ir al inicio"
            onClick={handleHomeNavigate}
            className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest">
            <img src={Logo} alt="Entre Hojas" className="h-12 w-12" />
          </button>
        )}
      </div>

      {showDesktopNavigation && (
        <Link
          to={logoTarget}
          className="hidden items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-darkest lg:flex">
          <img
            src={Logo}
            alt=""
            className="h-12 w-12 object-contain xl:h-14 xl:w-14"
          />
          <span className="whitespace-nowrap font-Outfit text-2xl font-semibold text-black text-shadow-sm xl:text-3xl">
            Entre Hojas
          </span>
        </Link>
      )}

      {showDesktopNavigation && (
        <nav
          aria-label="Navegación principal"
          className="hidden items-center justify-center gap-1 font-Outfit text-base text-black lg:flex xl:ml-4 xl:justify-start xl:gap-4">
          {[
            { label: "Inicio", to: "/", end: true },
            { label: "Categorías", to: "/categories" },
            { label: "Carrito", to: "/cart" },
            { label: "Nosotros", to: "/about" },
          ].map(({ label, to, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `relative whitespace-nowrap rounded-full px-4 py-2 transition hover:bg-bg-light/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest xl:px-6 ${isActive ? "bg-bg-light" : ""}`
              }>
              {label}
              {to === "/cart" && totalItems > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-dark px-1 font-Manrope text-xs text-white">
                  {totalItems}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      )}

      {!isCheckout && header.showSearch && (
        <div className="absolute left-1/2 top-1/2 w-[50%] max-w-2xl -translate-x-1/2 -translate-y-1/2 lg:static lg:col-start-3 lg:w-full lg:max-w-none lg:translate-x-0 lg:translate-y-0">
          <ProductSearch expanded />
        </div>
      )}

      {!isCheckout && header.showSearchIcon && (
        <div className="col-start-3 w-18 h-8 justify-self-center flex justify-between items-center">
          <Search className="w-5 h-5 cursor-pointer" />

          {header.showShare && <Share className="w-5 h-5 cursor-pointer" />}
        </div>
      )}

      {isOrder && (
        <h1 className="absolute left-1/2 -translate-x-1/2 font-Outfit text-xl font-semibold text-primary-darkest sm:text-2xl">
          Entre Hojas
        </h1>
      )}
    </div>
  );
}
