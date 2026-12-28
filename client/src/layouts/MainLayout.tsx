import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Footer, Header, LeafGradientBackground, SiteFooter } from "../Components/common";
import { ScrollPosition } from "../Components/mainLayout";
import { isStandalone } from "../utils/displayMode";
import { leafBackgroundFor, leafBackgroundIsShort } from "../utils/leafBackground";
export default function MainLayout() {
  const location = useLocation();
  const isCartPage = location.pathname === "/cart";
  const isCheckoutPage = location.pathname === "/checkout";
  const leafBackground = leafBackgroundFor(location.pathname);

  // La app instalada es solo el panel: si algo la lleva a la tienda, vuelve al admin.
  if (isStandalone()) return <Navigate to="/admin" replace />;

  return (
    <>
      <div className="relative isolate flex min-h-dvh flex-col bg-bg-light">
        <ScrollPosition />
        {leafBackground && (
          <LeafGradientBackground
            underHeader={false}
            desktopOnly={leafBackground === "desktop"}
            short={leafBackgroundIsShort(location.pathname)}
          />
        )}
        <Header />

        <main className="relative z-10 flex-1">
          {/* Fundido corto al cambiar de página. Solo opacidad: un transform rompería los headers fijos. */}
          <div key={location.pathname} className="animate-fade-in">
            <Outlet />
          </div>
        </main>
        {!isCartPage && !isCheckoutPage && <SiteFooter />}
        {!isCartPage && !isCheckoutPage && <Footer />}
      </div>
    </>
  );
}
