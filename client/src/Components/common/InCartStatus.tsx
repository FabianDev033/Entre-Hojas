import { Link } from "react-router-dom";

interface InCartStatusProps {
  inCart: number;
  /** Por qué no se pueden sumar más ("todas las disponibles"). El link lo da el botón, que ya lleva al carrito. */
  full?: string;
}

/**
 * Lo que hay de verdad en el carrito, no lo que está elegido en la ficha. La
 * región existe siempre para que los lectores de pantalla anuncien el cambio.
 */
export default function InCartStatus({ inCart, full }: InCartStatusProps) {
  return (
    <p aria-live="polite" className="font-Manrope text-sm text-primary-darkest">
      {inCart > 0 && (
        <>
          Tenés {inCart} en el carrito{full ? `, ${full}.` : ". "}
          {!full && (
            <Link
              to="/cart"
              className="inline-block py-1 font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest">
              Ver carrito
            </Link>
          )}
        </>
      )}
    </p>
  );
}
