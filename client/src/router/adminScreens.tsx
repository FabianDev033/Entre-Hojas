import { ProductsProvider } from "../contexts/ProductsContext";
import { Products } from "../pages/admin";

export { default as AdminLayout } from "../layouts/AdminLayout";
export { LogIn, Dashboard, Orders, AddProd, Shoppings } from "../pages/admin";
export { default as EditProduct } from "../pages/admin/EditProduct";
export { default as PurchaseEditor } from "../pages/admin/PurchaseEditor";
export { default as Offers } from "../pages/admin/Offers";
export { default as Families } from "../pages/admin/Families";
export { default as Combos } from "../pages/admin/Combos";
export { default as ComboEditor } from "../pages/admin/ComboEditor";

export function ProductsScreen() {
  return (
    <ProductsProvider>
      <Products />
    </ProductsProvider>
  );
}
