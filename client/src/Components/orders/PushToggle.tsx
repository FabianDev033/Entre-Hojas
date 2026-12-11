import { toast } from "react-toastify";
import { PhoneBell } from "../../assets/icons";
import { usePush } from "../../contexts/PushContext";

type Props = { compact?: boolean };

/** Prende o apaga los avisos push en este dispositivo. No aparece si el navegador o el servidor no los tienen. */
export default function PushToggle({ compact = false }: Props) {
  const { state, busy, enable, disable } = usePush();
  if (state !== "on" && state !== "off" && state !== "denied") return null;
  const on = state === "on";

  const toggle = async () => {
    if (state === "denied") {
      toast.info("Los avisos están bloqueados. Habilitalos para este sitio desde los ajustes del navegador.");
      return;
    }
    const error = on ? await disable() : await enable();
    if (error) toast.error(error);
    else toast.success(on ? "Listo, en este dispositivo ya no te llegan avisos." : "Listo, te mandamos un aviso de prueba.");
  };

  return (
    <button
      type="button"
      onClick={() => void toggle()}
      disabled={busy}
      aria-pressed={on}
      aria-label={on ? "Desactivar notificaciones en este dispositivo" : "Activar notificaciones en este dispositivo"}
      title={on ? "Notificaciones activadas en este dispositivo" : "Notificaciones desactivadas en este dispositivo"}
      className={`flex cursor-pointer items-center justify-center rounded-lg text-plum hover:bg-plum/10 disabled:cursor-wait disabled:opacity-60 ${
        compact ? "h-10 w-9" : "h-8 w-8"
      }`}>
      <PhoneBell off={!on} className="h-5 w-5" />
    </button>
  );
}
