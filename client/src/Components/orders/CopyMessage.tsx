import { toast } from "react-toastify";
import { copyText } from "../../utils/sharePage";

/** Copia el mensaje de WhatsApp de la orden, para pegarlo donde haga falta. */
export default function CopyMessage({ text, className = "" }: { text: string; className?: string }) {
  const copy = async () => {
    try {
      await copyText(text);
      toast.success("Mensaje copiado.");
    } catch {
      toast.error("No se pudo copiar el mensaje.");
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label="Copiar mensaje para el cliente"
      className={`shrink-0 cursor-pointer rounded-full border border-black/30 px-3 font-Manrope text-black/80 transition hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-plum ${className}`}>
      Copiar
    </button>
  );
}
