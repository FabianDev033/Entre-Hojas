import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Close } from "../../assets/icons";

/**
 * Contenedor de los modales de la ficha. En el celu es una hoja que sube
 * desde abajo y mide lo que mide su contenido; en la PC, `center` es una
 * tarjeta al medio y `side` un panel a la derecha.
 */
export default function DetailSheet({
  title,
  subtitle,
  onClose,
  children,
  footer,
  desktop = "center",
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  desktop?: "center" | "side";
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const layout =
    desktop === "side"
      ? "lg:flex-row lg:justify-end lg:items-stretch"
      : "lg:justify-center lg:items-center lg:p-8";
  const panel =
    desktop === "side"
      ? "lg:h-full lg:max-h-none lg:w-md lg:max-w-none lg:rounded-none lg:rounded-l-2xl lg:animate-slide-in-right"
      : "lg:max-w-md lg:rounded-2xl lg:animate-pop-in";

  // Portal al body: así queda por encima del menú flotante del celu.
  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex flex-col justify-end animate-fade-in bg-black/60 backdrop-blur-[1px] ${layout}`}
      onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-sheet-title"
        onClick={(event) => event.stopPropagation()}
        className={`mx-auto flex max-h-[88svh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl bg-bg-light shadow-xl animate-sheet-up lg:mx-0 ${panel}`}>
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-black/15 lg:hidden" aria-hidden="true" />
        <header className="flex shrink-0 items-start justify-between gap-4 px-5 pt-3 pb-4 lg:px-6 lg:pt-6">
          <div className="flex flex-col gap-1">
            <h2 id="detail-sheet-title" className="font-Outfit text-xl text-black">
              {title}
            </h2>
            {subtitle && <p className="font-Manrope text-sm font-light text-black/60">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-black/5 text-black/60 hover:bg-black/10">
            <Close className="size-3" />
          </button>
        </header>
        <div className="min-h-0 overflow-y-auto px-5 pb-5 lg:px-6 lg:pb-6">{children}</div>
        {footer && <footer className="shrink-0 border-t border-black/10 px-5 py-4 lg:px-6">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
