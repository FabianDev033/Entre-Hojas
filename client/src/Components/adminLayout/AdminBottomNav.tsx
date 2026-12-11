import { NavLink, useLocation } from "react-router-dom";
import { AddProduct, Bag, Home, Orders, Products } from "../../assets/icons";

const items = [
  { label: "Órdenes", to: "/admin/ordenes", icon: Orders },
  { label: "Productos", to: "/admin/productos", icon: Products },
  { label: "Inicio", to: "/admin", icon: Home, end: true, main: true },
  { label: "Agregar producto", to: "/admin/agregarProducto", icon: AddProduct },
  { label: "Compras", to: "/admin/Compras", icon: Bag },
];

/** Navegación del panel en celular y tablet: solo íconos, con Inicio destacado al centro. */
export default function AdminBottomNav() {
  const { pathname } = useLocation();
  // Los formularios de producto tienen su propia barra de Cancelar / Guardar.
  const isProductForm =
    pathname.endsWith("/editar") || pathname.startsWith("/admin/agregarProducto");
  if (isProductForm) return null;

  return (
    <nav
      aria-label="Navegación del panel"
      className="fixed inset-x-0 bottom-0 z-30 px-4 pb-4 lg:hidden">
      <ul className="mx-auto flex h-16 max-w-md items-center justify-around rounded-full bg-nav px-2 shadow-md">
        {items.map(({ label, to, icon: Icon, end, main }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              aria-label={label}
              title={label}
              className={({ isActive }) =>
                `flex items-center justify-center rounded-full text-black transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum ${
                  main
                    ? `-mt-4 h-16 w-16 text-bg-light shadow-md ${isActive ? "bg-plum-soft" : "bg-plum-soft/80"}`
                    : `h-12 w-12 ${isActive ? "bg-mauve-strong" : "hover:bg-mauve/60"}`
                }`
              }>
              <Icon aria-hidden="true" className={main ? "h-8 w-8" : "h-7 w-7"} />
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
