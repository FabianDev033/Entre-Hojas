import { useId, useState, type ReactNode } from "react";
import { Arrow2 } from "../../assets/icons";

/**
 * Sección del formulario de producto: en desktop es un bloque con título;
 * en celular es un desplegable con un resumen a la derecha.
 */
export default function FormSection({
  title,
  summary,
  collapsible,
  defaultOpen = false,
  className = "",
  children,
}: {
  title: string;
  summary?: string;
  collapsible: boolean;
  defaultOpen?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  if (!collapsible) {
    return (
      <section className={`flex min-w-0 flex-col gap-4 ${className}`}>
        <h2 className="font-Outfit text-xl font-medium">{title}</h2>
        {children}
      </section>
    );
  }

  return (
    <section className={`min-w-0 rounded-2xl bg-bg-light shadow-sm ${className}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-16 w-full cursor-pointer items-center gap-4 px-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum">
        <h2 className="flex-1 font-Outfit text-xl font-medium">{title}</h2>
        {summary && <span className="font-Manrope text-sm text-black/70">{summary}</span>}
        <Arrow2
          aria-hidden="true"
          className={`h-4 w-4 transition-transform ${open ? "-rotate-90" : "rotate-90"}`}
        />
      </button>
      {open && (
        <div id={panelId} className="flex animate-expand flex-col gap-4 px-4 pb-4">
          {children}
        </div>
      )}
    </section>
  );
}
