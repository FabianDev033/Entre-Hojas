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
  /** Celular: solo el punto y los botones, del alto del buscador. */
  compact?: boolean;
  /**
   * Celular con el buscador abierto: queda un solo botón con el punto de "en vivo";
   * al tocarlo se despliegan la campana y el celular, y el buscador se achica.
   */
  collapsed?: boolean;
  onExpand?: () => void;
};

/** Indica si las órdenes llegan en vivo y deja prender o apagar el aviso sonoro y las notificaciones push. */
export default function LiveStatus({ compact = false, collapsed = false, onExpand }: Props) {
  const { liveStatus } = useOrders();
  const [soundOn, setSoundOn] = useState(isOrderSoundOn);
  const live = liveStatus === "live";

  const toggleSound = () => {
    setOrderSound(!soundOn);
    setSoundOn(!soundOn);
  };

  const dot = (
    <span aria-hidden="true" className="relative flex h-2 w-2">
      {live && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal opacity-60" />}
      <span className={`relative inline-flex h-2 w-2 rounded-full ${live ? "bg-teal" : "bg-black/30"}`} />
    </span>
  );

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={onExpand}
        aria-label={`${labels[liveStatus]}. Mostrar sonido y notificaciones`}
        className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-plum/60 bg-bg-light">
        {dot}
      </button>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center font-Manrope text-black ${
        compact
          ? "h-12 gap-1 rounded-xl border border-plum/60 bg-bg-light pl-3 pr-1"
          : "h-10 gap-3 rounded-sm border border-alt-dark bg-bg-light pl-4 pr-1 text-sm shadow-md"
      }`}>
      <span className="flex items-center gap-2" role="status" title={labels[liveStatus]}>
        {dot}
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
