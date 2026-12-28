import { createBrowserRouter } from "react-router-dom";

import MainLayout from "../layouts/MainLayout";
import { Home, Category, Cart, About, Checkout, Order, ComboDetail } from "../pages/main";
import { ProductList, PlantDetail } from "../Components/mainLayout";

/**
 * Pantallas del panel: bajan recién al entrar a /admin, para que quien compra no
 * las descargue. Van todas en un solo archivo: una vez adentro no se pide nada
 * más, aunque haya un deploy con el panel abierto.
 */
const adminScreen = (name: keyof typeof import("./adminScreens")) => async () => ({
  Component: (await import("./adminScreens"))[name],
});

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
    HydrateFallback: () => null,
    lazy: adminScreen("LogIn"),
  },
  {
    path: "/admin",
    HydrateFallback: () => null,
    lazy: adminScreen("AdminLayout"),
    children: [
      { index: true, lazy: adminScreen("Dashboard") },
      { path: "ordenes", lazy: adminScreen("Orders") },
      { path: "productos", lazy: adminScreen("ProductsScreen") },
      { path: "productos/:id/editar", lazy: adminScreen("EditProduct") },
      { path: "ofertas", lazy: adminScreen("Offers") },
      { path: "combos", lazy: adminScreen("Combos") },
      { path: "combos/nuevo", lazy: adminScreen("ComboEditor") },
      { path: "combos/:id/editar", lazy: adminScreen("ComboEditor") },
      { path: "familias", lazy: adminScreen("Families") },
      { path: "agregarProducto", lazy: adminScreen("AddProd") },
      { path: "Compras", lazy: adminScreen("Shoppings") },
      { path: "Compras/nueva", lazy: adminScreen("PurchaseEditor") },
      { path: "Compras/:id/editar", lazy: adminScreen("PurchaseEditor") },
    ],
  },
]);
