import { Outlet, useLocation } from "react-router-dom";
import { Footer, Header } from "../Components/common";
import { ScrollToTop } from "../Components/mainLayout";
export default function MainLayout() {
  const location = useLocation();
  const isCartPage = location.pathname === "/cart";
  const isCheckoutPage = location.pathname === "/checkout";

  return (
    <>
      <div className="relative isolate flex min-h-svh flex-col bg-bg-light">
        <ScrollToTop />
        <Header />

        <main className="relative z-10 flex-1">
          <Outlet />
        </main>
        {!isCartPage && !isCheckoutPage && <Footer />}
      </div>
    </>
  );
}
