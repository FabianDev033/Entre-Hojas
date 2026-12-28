import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import Notice from "./Notice";
import { primaryPurchaseButton } from "./purchaseButtons";

/** Ficha que no se puede mostrar. Deja lugar arriba para los botones flotantes del celu. */
function DetailMessage({ children }: { children: ReactNode }) {
  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-5 px-4 pt-24 pb-16 text-center text-black lg:rounded-md lg:bg-bg-light lg:px-8 lg:py-16">
      {children}
    </section>
  );
}

/** La planta o el combo no existe, se ocultó o venció. */
export function DetailGone({ title }: { title: string }) {
  return (
    <DetailMessage>
      <h1 className="font-Outfit text-2xl">{title}</h1>
      <Link to="/categories" className={primaryPurchaseButton}>
        Ver el catálogo
      </Link>
    </DetailMessage>
  );
}

/** Falló la carga: se puede reintentar sin salir de la página. */
export function DetailError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <DetailMessage>
      <Notice className="w-full text-left">{message}</Notice>
      <button type="button" onClick={onRetry} className={primaryPurchaseButton}>
        Reintentar
      </button>
    </DetailMessage>
  );
}
