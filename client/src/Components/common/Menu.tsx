import { useLocation } from "react-router-dom";
import { Logo } from "../../assets/images";
import {
  Dashboard,
  Orders,
  Products,
  AddProduct,
  Bag,
  LogOut,
  Plant,
  Tag,
  LeafCategory,
  IdealGift,
} from "../../assets/icons";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { isStandalone } from "../../utils/displayMode";
import ThemeToggle from "../adminLayout/ThemeToggle";
import DevCredit from "./DevCredit";
export default function Menu() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { logout: endSession } = useAuth();

  const logout = () => {
    endSession()
      .then(() => {
        navigate("/admin/login");
      })
      .catch((error) => {
        console.error("Error during logout:", error);
      });
  };

  // En la app instalada (PWA) el panel no sale a la tienda.
  const installed = isStandalone();
  const navigateStore = () => {
    navigate(installed ? "/admin" : "/");
  };

  const menu = [
    {
      name: "Dashboard",
      icon: <Dashboard className="w-7 aspect-square" />,
      path: "/admin",
      navigate: () => {
        navigate("/admin");
      },
    },
    {
      name: "Órdenes",
      icon: <Orders className="w-7 aspect-square" />,
      path: "/admin/ordenes",
      navigate: () => {
        navigate("ordenes");
      },
    },
    {
      name: "Productos",
      icon: <Products className="w-7 aspect-square" />,
      path: "/admin/productos",
      navigate: () => {
        navigate("productos");
      },
    },
    {
      name: "Ofertas",
      icon: <Tag className="w-7 aspect-square" />,
      path: "/admin/ofertas",
      navigate: () => {
        navigate("ofertas");
      },
    },
    {
      name: "Combos",
      icon: <IdealGift className="w-7 h-7 p-0.5" />,
      path: "/admin/combos",
      navigate: () => {
        navigate("combos");
      },
    },
    {
      name: "Familias",
      icon: <LeafCategory className="w-7 aspect-square" />,
      path: "/admin/familias",
      navigate: () => {
        navigate("familias");
      },
    },
    {
      name: "Agregar Producto",
      icon: <AddProduct className="w-7 aspect-square" />,
      path: "/admin/agregarProducto",
      navigate: () => {
        navigate("agregarProducto");
      },
    },
    {
      name: "Compras",
      icon: <Bag className="w-7 aspect-square" />,
      path: "/admin/Compras",
      navigate: () => {
        navigate("Compras");
      },
    },
  ];
  return (
    <aside className="w-60 h-svh overflow-x-hidden overflow-y-auto overscroll-y-contain bg-bg-dark flex flex-col items-center gap-8">
      <section className="w-11/12 flex flex-col gap-3 mt-3">
        <img
          src={Logo}
          alt=""
          className="w-16 aspect-square cursor-pointer"
          onClick={() => navigateStore()}
        />
        <span className="font-Outfit font-medium text-3xl text-black text-shadow-2xs">
          Entre Hojas
        </span>
      </section>
      <nav className="w-full px-1 flex flex-col items-center gap-2 text-black font-Outfit font-normal text-lg">
        {menu.map((item, index) => (
          <div
            key={index}
            className={`flex gap-3 items-center cursor-pointer w-full px-3 py-2 rounded-md transition-all ease-in-out duration-300 ${pathname === item.path || (item.path !== "/admin" && pathname.startsWith(`${item.path}/`)) ? "bg-bg-light shadow-md text-alt" : "hover:bg-bg-light/60"}`}
            onClick={item.navigate}>
            {item.icon}
            <span className="text-black">{item.name}</span>
          </div>
        ))}
      </nav>
      {/* Salidas del panel, siempre al pie: en notebooks bajas no tienen que quedar cortadas. */}
      <section className="w-full mt-auto mb-4 flex flex-col gap-4 pl-4 font-Outfit font-normal text-lg text-black">
        <ThemeToggle label className="w-full" />
        {!installed && (
          <button
            type="button"
            className="w-full flex gap-3 cursor-pointer hover:text-alt-dark transition-all ease-in-out duration-200"
            onClick={navigateStore}>
            <Plant aria-hidden="true" className="w-6 aspect-square" />
            Ver tienda
          </button>
        )}
        <button
          type="button"
          className="w-full flex gap-3 cursor-pointer hover:text-alt-dark transition-all ease-in-out duration-200"
          onClick={() => logout()}>
          <LogOut aria-hidden="true" className="w-6 aspect-square" />
          Cerrar sesión
        </button>
        <DevCredit prefix="Hecho por" className="pr-4 font-Manrope text-xs text-black/40" />
      </section>
    </aside>
  );
}
