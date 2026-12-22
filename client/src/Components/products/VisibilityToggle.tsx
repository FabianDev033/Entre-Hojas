import { useState } from "react";
import { toast } from "react-toastify";
import { Eye, EyeOff } from "../../assets/icons";
import { useProducts, type Product } from "../../contexts/ProductsContext";
import { shortName } from "../../utils/shortName";

/** Botón de ojo del inventario: muestra u oculta la planta en la tienda al instante. */
export default function VisibilityToggle({ product, className = "" }: { product: Product; className?: string }) {
  const { setVisible } = useProducts();
  const [isSaving, setIsSaving] = useState(false);
  const label = product.visible
    ? `Ocultar ${product.nombre} de la tienda`
    : `Mostrar ${product.nombre} en la tienda`;

  const toggle = async () => {
    setIsSaving(true);
    try {
      await setVisible(product.id, !product.visible);
      toast.success(`${product.visible ? "Oculta" : "Visible"} en la tienda: ${shortName(product.nombre)}`);
    } catch {
      toast.error("No se pudo cambiar la visibilidad.");
    } finally {
      setIsSaving(false);
    }
  };

  const Icon = product.visible ? Eye : EyeOff;
  return (
    <button
      type="button"
      onClick={() => void toggle()}
      disabled={isSaving}
      aria-label={label}
      aria-pressed={!product.visible}
      title={product.visible ? "Visible en la tienda" : "Oculto en la tienda"}
      className={`flex shrink-0 cursor-pointer items-center justify-center rounded-full transition hover:bg-mauve/40 disabled:opacity-50 ${product.visible ? "text-plum" : "text-cancel"} ${className}`}>
      <Icon aria-hidden="true" className="h-5 w-5" />
    </button>
  );
}
