import { useLocation, useNavigate } from "react-router-dom";

/**
 * "Volver" de la tienda. Si se entró directo por un link compartido no hay
 * página anterior: en vez de salir de la tienda, lleva al catálogo.
 */
export function useGoBack() {
  const navigate = useNavigate();
  // React Router le pone "default" a la primera página de la visita.
  const isFirstPage = useLocation().key === "default";

  return () => {
    if (isFirstPage) navigate("/categories");
    else navigate(-1);
  };
}
