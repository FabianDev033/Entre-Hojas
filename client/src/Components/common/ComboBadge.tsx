import { IdealGift } from "../../assets/icons";

/** Cinta de la tarjeta cuando la planta viene en un combo disponible. */
export default function ComboBadge() {
  return (
    <div className="w-full z-10">
      <div className="flex w-fit max-w-full items-center gap-1 rounded-r-sm bg-alt-dark px-2 py-1 text-white lg:px-3">
        <IdealGift aria-hidden="true" className="h-3 w-3 shrink-0 lg:h-4 lg:w-4" />
        <span className="font-Manrope text-xs font-light lg:text-sm">EN COMBO</span>
      </div>
    </div>
  );
}
