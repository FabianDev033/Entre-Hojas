import { Navigate, Outlet, useLocation } from "react-router-dom";
import { AdminListSkeleton, Skeleton } from "../Components/common";
import { Menu } from "../Components/common";
import { AdminBottomNav } from "../Components/adminLayout";
import { DashboardStatsProvider } from "../contexts/DashboardStatsContext";
import { OrdersProvider } from "../contexts/OrdersContext";
import { PushProvider } from "../contexts/PushContext";
import { useAuth } from "../contexts/AuthContext";
import { useAdminPwa } from "../hooks/useAdminPwa";
import { useApplyAdminTheme } from "../hooks/useAdminTheme";

export default function AdminLayout() {
  const { currentUser, isLoading } = useAuth();
  const location = useLocation();
  useAdminPwa();
  useApplyAdminTheme();

  if (isLoading) {
    return (
      <main className="flex min-h-svh flex-col gap-6 bg-bg-dark p-6 font-Manrope">
        <Skeleton className="h-8 w-48 rounded-full" />
        <AdminListSkeleton label="Verificando sesión..." rows={4} className="max-w-2xl" />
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
              <div key={location.pathname} className="animate-fade-in">
                <Outlet />
              </div>
            </PushProvider>
          </OrdersProvider>
        </DashboardStatsProvider>
      </main>

      <AdminBottomNav />
    </div>
  );
}
