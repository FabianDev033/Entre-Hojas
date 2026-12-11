import { useState } from "react";
import { Bell } from "../../assets/icons";
import { useOrders } from "../../contexts/OrdersContext";
import { isOrderSoundOn, setOrderSound } from "../../utils/newOrderAlert";
import PushToggle from "./PushToggle";

const labels = {
  live: "En vivo",
  connecting: "Conectando…",
  offline: "Reconectando…",
} as const;

type Props = {
  /** Celular: solo el punto y la campana, del alto del buscador. */
  compact?: boolean;
};

/** Indica si las órdenes llegan en vivo y deja prender o apagar el aviso sonoro y las notificaciones push. */
export default function LiveStatus({ compact = false }: Props) {
  const { liveStatus } = useOrders();
  const [soundOn, setSoundOn] = useState(isOrderSoundOn);
  const live = liveStatus === "live";

  const toggleSound = () => {
    setOrderSound(!soundOn);
    setSoundOn(!soundOn);
  };

  return (
    <div
      className={`flex shrink-0 items-center font-Manrope text-black ${
        compact
          ? "h-12 gap-1 rounded-xl border border-plum/60 bg-bg-light pl-3 pr-1"
          : "h-10 gap-3 rounded-sm border border-alt-dark bg-bg-light pl-4 pr-1 text-sm shadow-md"
      }`}>
      <span className="flex items-center gap-2" role="status" title={labels[liveStatus]}>
        <span aria-hidden="true" className="relative flex h-2 w-2">
          {live && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal opacity-60" />}
          <span className={`relative inline-flex h-2 w-2 rounded-full ${live ? "bg-teal" : "bg-black/30"}`} />
        </span>
        <span className={compact ? "sr-only" : ""}>{labels[liveStatus]}</span>
      </span>
      <button
        type="button"
        onClick={toggleSound}
        aria-pressed={soundOn}
        aria-label={soundOn ? "Silenciar aviso de orden nueva" : "Activar aviso de orden nueva"}
        title={soundOn ? "Aviso sonoro activado" : "Aviso sonoro silenciado"}
        className={`flex cursor-pointer items-center justify-center rounded-lg text-plum hover:bg-plum/10 ${
          compact ? "h-10 w-9" : "h-8 w-8"
        }`}>
        <Bell off={!soundOn} className="h-5 w-5" />
      </button>
      <PushToggle compact={compact} />
    </div>
  );
}
