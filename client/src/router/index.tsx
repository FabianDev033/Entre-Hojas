import { createBrowserRouter } from "react-router-dom";

import { MainLayout, AdminLayout } from "../layouts";
import {
  Home,
  Category,
  Cart,
  About,
  Checkout,
  Order,
  ComboDetail,
  LogIn,
  Dashboard,
  Orders,
  Products,
  AddProd,
  Shoppings,
} from "../pages";
import { ProductList, PlantDetail } from "../Components/mainLayout";
import { ProductsProvider } from "../contexts/ProductsContext";
import EditProduct from "../pages/admin/EditProduct";
import PurchaseEditor from "../pages/admin/PurchaseEditor";
import Offers from "../pages/admin/Offers";
import Families from "../pages/admin/Families";
import Combos from "../pages/admin/Combos";
import ComboEditor from "../pages/admin/ComboEditor";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <MainLayout />,
    children: [
      {
        index: true,
        element: <Home />,
      },
      {
        path: "/categories",
        element: <Category />,
      },
      {
        path: "/categories/:family",
        element: <ProductList />,
      },
      {
        path: "/detalle/:id",
        element: <PlantDetail />,
      },
      {
        path: "/combo/:id",
        element: <ComboDetail />,
      },
      {
        path: "/cart",
        element: <Cart />,
      },
      {
        path: "/about",
        element: <About />,
      },
      {
        path: "/checkout",
        element: <Checkout />,
      },
      {
        path: "/orden/:trackingCode",
        element: <Order />,
      },
    ],
  },
  {
    path: "/admin/login",
    element: <LogIn />,
  },
  {
    path: "/admin",
    element: <AdminLayout />,
    children: [
      {
        index: true,
        element: <Dashboard />,
      },
      {
        path: "ordenes",
        element: <Orders />,
      },
      {
        path: "productos",
        element: <ProductsProvider><Products /></ProductsProvider>,
      },
      {
        path: "productos/:id/editar",
        element: <EditProduct />,
      },
      {
        path: "ofertas",
        element: <Offers />,
      },
      {
        path: "combos",
        element: <Combos />,
      },
      {
        path: "combos/nuevo",
        element: <ComboEditor />,
      },
      {
        path: "combos/:id/editar",
        element: <ComboEditor />,
      },
      {
        path: "familias",
        element: <Families />,
      },
      {
        path: "agregarProducto",
        element: <AddProd />,
      },
      {
        path: "Compras",
        element: <Shoppings />,
      },
      {
        path: "Compras/nueva",
        element: <PurchaseEditor />,
      },
      {
        path: "Compras/:id/editar",
        element: <PurchaseEditor />,
      },
    ],
  },
]);
