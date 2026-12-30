import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AddCart } from "../../assets/icons";
import { primaryPurchaseButton, secondaryPurchaseButton } from "./purchaseButtons";

/** Cuánto dura el "Agregado al carrito" antes de volver a ofrecer agregar. */
const FEEDBACK_MS = 2000;

interface AddToCartButtonProps {
  onAdd: () => void;
  /** Ya está en el carrito todo lo que se puede comprar: el botón pasa a llevar al carrito. */
  isFull: boolean;
  /** Botón principal (verde pleno) en vez del secundario. */
  primary?: boolean;
}

/** "Agregar al carrito" de las fichas. Cada toque confirma por un momento y el botón vuelve a su estado normal. */
export default function AddToCartButton({ onAdd, isFull, primary = false }: AddToCartButtonProps) {
  // Cuenta los toques para que uno nuevo reinicie la espera.
  const [taps, setTaps] = useState(0);
  const [isConfirming, setIsConfirming] = useState(false);

  useEffect(() => {
    if (taps === 0) return;
    const timer = window.setTimeout(() => setIsConfirming(false), FEEDBACK_MS);
    return () => window.clearTimeout(timer);
  }, [taps]);

  const className = primary ? primaryPurchaseButton : secondaryPurchaseButton;

  if (isFull && !isConfirming) {
    return (
      <Link to="/cart" className={className}>
        Ver carrito
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        if (isFull) return;
        onAdd();
        setIsConfirming(true);
        setTaps((current) => current + 1);
      }}
      className={className}>
      <AddCart className="mr-2 shrink-0 max-[359px]:hidden" />
      <span className="text-center leading-tight">{isConfirming ? "Agregado al carrito" : "Agregar al carrito"}</span>
    </button>
  );
}
