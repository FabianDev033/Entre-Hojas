import { toast } from "react-toastify";
import { PhoneBell } from "../../assets/icons";
import { usePush } from "../../contexts/PushContext";

/**
 * Invita a activar los avisos en el celular (una vez; "Ahora no" lo esconde y queda
 * el botón del encabezado). En iPhone fuera de la app instalada explica cómo instalarla.
 */
export default function PushPrompt() {
  const { state, busy, dismissed, enable, dismiss } = usePush();
  if (dismissed || (state !== "off" && state !== "needs-install")) return null;
  const needsInstall = state === "needs-install";

  const activate = async () => {
    const error = await enable();
    if (error) toast.error(error);
    else toast.success("Listo, te mandamos un aviso de prueba.");
  };

  return (
    <section
      aria-label="Notificaciones"
      className="flex flex-col gap-4 rounded-2xl border border-plum/40 bg-bg-light p-4 font-Manrope text-black">
      <div className="flex items-start gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-plum text-bg-light">
          <PhoneBell aria-hidden="true" className="h-6 w-6" />
        </span>
        <div className="flex flex-col gap-1">
          <p className="font-Outfit text-lg">Enterate de cada orden nueva</p>
          <p className="text-sm text-black/70">
            {needsInstall
              ? "En iPhone los avisos llegan con el panel instalado: tocá Compartir y después “Agregar a inicio”."
              : "Te llega un aviso a este celular, aunque tengas el panel cerrado, con cada orden nueva y cuando una planta queda con poco stock."}
          </p>
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={dismiss}
          className="h-10 cursor-pointer rounded-full px-4 font-Outfit text-base text-plum hover:bg-plum/10">
          {needsInstall ? "Entendido" : "Ahora no"}
        </button>
        {!needsInstall && (
          <button
            type="button"
            onClick={() => void activate()}
            disabled={busy}
            className="h-10 cursor-pointer rounded-full bg-plum px-6 font-Outfit text-base text-bg-light hover:bg-plum-dark disabled:cursor-wait disabled:opacity-60">
            {busy ? "Activando…" : "Activar"}
          </button>
        )}
      </div>
    </section>
  );
}
