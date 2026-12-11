import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Footer, Header, LeafGradientBackground } from "../Components/common";
import { ScrollToTop } from "../Components/mainLayout";
import { isStandalone } from "../utils/displayMode";
export default function MainLayout() {
  const location = useLocation();
  const isCartPage = location.pathname === "/cart";
  const isCheckoutPage = location.pathname === "/checkout";

  // La app instalada es solo el panel: si algo la lleva a la tienda, vuelve al admin.
  if (isStandalone()) return <Navigate to="/admin" replace />;

  return (
    <>
      <div className="relative isolate flex min-h-svh flex-col bg-bg-light">
        <ScrollToTop />
        {location.pathname === "/categories" && <LeafGradientBackground />}
        <Header />

        <main className="relative z-10 flex-1">
          <Outlet />
        </main>
        {!isCartPage && !isCheckoutPage && <Footer />}
      </div>
    </>
  );
}
