import { Navigate, Outlet } from "react-router-dom";
import { Menu } from "../Components/common";
import { AdminBottomNav } from "../Components/adminLayout";
import { DashboardStatsProvider } from "../contexts/DashboardStatsContext";
import { OrdersProvider } from "../contexts/OrdersContext";
import { PushProvider } from "../contexts/PushContext";
import { useAuth } from "../contexts/AuthContext";
import { useAdminPwa } from "../hooks/useAdminPwa";

export default function AdminLayout() {
  const { currentUser, isLoading } = useAuth();
  useAdminPwa();

  if (isLoading) {
    return (
      <main className="min-h-svh bg-bg-dark p-6 font-Manrope" role="status">
        Verificando sesión...
      </main>
    );
  }

  if (!currentUser) return <Navigate to="/admin/login" replace />;

  return (
    <div className="min-h-svh bg-bg-dark lg:flex lg:h-svh lg:overflow-hidden">
      <aside className="hidden shrink-0 lg:block">
        <Menu />
      </aside>

      <main className="min-w-0 flex-1 pb-28 lg:pb-0">
        <DashboardStatsProvider>
          <OrdersProvider>
            <PushProvider>
              <Outlet />
            </PushProvider>
          </OrdersProvider>
        </DashboardStatsProvider>
      </main>

      <AdminBottomNav />
    </div>
  );
}
