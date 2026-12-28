import { useEffect, useEffectEvent, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Close } from "../../assets/icons";

/**
 * Contenedor de los modales de la ficha. En el celu es una hoja que sube
 * desde abajo y mide lo que mide su contenido; en la PC es una tarjeta al medio.
 */
export default function DetailSheet({
  title,
  subtitle,
  onClose,
  children,
  footer,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** En la PC, tarjeta más ancha (p. ej. para un mapa). */
  wide?: boolean;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const close = useEffectEvent(onClose);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, []);

  // El foco entra al modal, la página de atrás queda inerte y al cerrar vuelve a donde estaba.
  useEffect(() => {
    const page = document.getElementById("root");
    const opener = document.activeElement;
    page?.setAttribute("inert", "");
    dialogRef.current?.focus();
    return () => {
      page?.removeAttribute("inert");
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);

  // El "atrás" del celu cierra el modal en vez de salir de la página: se suma
  // una entrada al historial, que se quita si el modal se cierra de otra forma.
  useEffect(() => {
    let closedByBack = false;
    const onBack = () => {
      closedByBack = true;
      close();
    };
    if (!window.history.state?.sheet) {
      window.history.pushState({ ...window.history.state, sheet: true }, "");
    }
    window.addEventListener("popstate", onBack);
    return () => {
      window.removeEventListener("popstate", onBack);
      if (closedByBack) return;
      // Con espera: en desarrollo React monta dos veces y el modal sigue abierto.
      window.setTimeout(() => {
        if (window.history.state?.sheet && !document.querySelector("[data-detail-sheet]")) window.history.back();
      });
    };
  }, []);

  // Portal al body: así queda por encima del menú flotante del celu.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end animate-fade-in bg-black/60 backdrop-blur-[1px] lg:items-center lg:justify-center lg:p-8"
      onClick={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        data-detail-sheet
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-sheet-title"
        onClick={(event) => event.stopPropagation()}
        className={`mx-auto flex ${wide ? "max-h-[92svh]" : "max-h-[88svh]"} w-full max-w-xl flex-col overflow-hidden rounded-t-2xl bg-bg-light shadow-xl outline-none animate-sheet-up lg:mx-0 lg:rounded-2xl ${wide ? "lg:max-w-3xl" : "lg:max-w-md"} lg:animate-pop-in`}>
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
