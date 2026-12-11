import { useState } from "react";
import { useOrders } from "../../contexts/OrdersContext";
import { isOrderSoundOn, setOrderSound } from "../../utils/newOrderAlert";

const labels = {
  live: "En vivo",
  connecting: "Conectando…",
  offline: "Reconectando…",
} as const;

/** Muestra si el panel recibe las órdenes en vivo y deja prender o apagar el sonido de orden nueva. */
export default function LiveStatus() {
  const { liveStatus } = useOrders();
  const [soundOn, setSoundOn] = useState(isOrderSoundOn);

  const toggleSound = () => {
    setOrderSound(!soundOn);
    setSoundOn(!soundOn);
  };

  return (
    <div className="flex items-center gap-3 font-Manrope text-sm text-black/70">
      <span className="flex items-center gap-2" role="status">
        <span
          aria-hidden="true"
          className={`h-2 w-2 rounded-full ${liveStatus === "live" ? "bg-teal" : "bg-black/30"}`}
        />
        {labels[liveStatus]}
      </span>
      <button
        type="button"
        onClick={toggleSound}
        aria-pressed={soundOn}
        className="cursor-pointer rounded-lg border border-black/20 px-2 py-1 hover:bg-black/5">
        {soundOn ? "Sonido: sí" : "Sonido: no"}
      </button>
    </div>
  );
}
