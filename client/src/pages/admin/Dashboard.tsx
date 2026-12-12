import { useAuth } from "../../contexts/AuthContext";
import { Navigate, useSearchParams } from "react-router-dom";
import DesktopIdeaA from "../../Components/adminLayout/dashboardIdeas/DesktopIdeaA";
import DesktopIdeaB from "../../Components/adminLayout/dashboardIdeas/DesktopIdeaB";
import { MobileDashboard, StatCard } from "../../Components/adminLayout";
import { useIsDesktop } from "../../hooks/useMediaQuery";

export default function Dashboard() {
  const { currentUser, isLoading } = useAuth();
  const isDesktop = useIsDesktop();
  // Temporal: ?diseno=a / ?diseno=b muestran las dos ideas nuevas.
  const [params] = useSearchParams();
  const idea = params.get("diseno") === "a" ? "a" : params.get("diseno") === "b" ? "b" : undefined;

  if (isLoading) return null;

  if (!currentUser) return <Navigate to="/admin/login" replace />;
  if (!isDesktop) return <MobileDashboard idea={idea} />;
  if (idea === "a") return <DesktopIdeaA />;
  if (idea === "b") return <DesktopIdeaB />;
  const today: Date = new Date();
  const formattedDate = today
    .toLocaleDateString("es-AR", {
      weekday: "long",
      day: "numeric",
      month: "long",
    })
    .replace(/^./, (char) => char.toUpperCase());
  return (
    <main className="w-full h-svh bg-bg-dark flex flex-col items-center">
      <section className="flex flex-col gap-3 font-Outfit w-11/12 py-2">
        <span className="font-medium text-3xl text-black">
          Hola {currentUser.user}
        </span>
        <span className="font-light text-md text-black/80">
          {formattedDate}
        </span>
      </section>
      <section className="w-11/12 h-10/12 mt-5 grid grid-cols-3 grid-rows-4 gap-7">
        <StatCard metric="sells" />
        <StatCard metric="orders" />
        <StatCard metric="AOV" />
        <StatCard metric="sumOrders" />
        <StatCard metric="stock" />
        <StatCard metric="revenue" />
        <StatCard metric="performance" />
      </section>
    </main>
  );
}
