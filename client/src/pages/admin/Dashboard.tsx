import { useAuth } from "../../contexts/AuthContext";
import { Navigate } from "react-router-dom";
import { DesktopDashboard, MobileDashboard } from "../../Components/adminLayout";
import { useIsDesktop } from "../../hooks/useMediaQuery";

export default function Dashboard() {
  const { currentUser, isLoading } = useAuth();
  const isDesktop = useIsDesktop();

  if (isLoading) return null;

  if (!currentUser) return <Navigate to="/admin/login" replace />;
  return isDesktop ? <DesktopDashboard /> : <MobileDashboard />;
}
