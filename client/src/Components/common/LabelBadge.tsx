import {
  Promo,
  Fuego,
  BestSeller,
  New,
  CameBack,
  IdealGift,
  OurSelection,
  LimitedEdition,
} from "../../assets/icons";
import { productLabels } from "../../utils/productLabels";

const ICON_SIZE = "h-3 w-3 shrink-0";

export default function LabelBadge({
  label,
  desktopScale = false,
}: {
  label: string;
  desktopScale?: boolean;
}) {
  const selected = productLabels.find((option) => option.value === label);

  if (!selected) return null;

  const iconSize = desktopScale
    ? "h-3 w-3 shrink-0 lg:h-4 lg:w-4"
    : ICON_SIZE;

  return (
    <div className="w-full z-10">
      <div
        className={`flex w-fit max-w-full py-1 px-2 mb-auto items-center gap-1 rounded-r-sm text-white ${desktopScale ? "lg:py-1 lg:px-3" : ""} ${selected.color}`}>
        {(label === "promo" || label === "oferta") && (
          <Promo className={iconSize} />
        )}
        {label === "top" && <BestSeller className={iconSize} />}
        {label === "ultimo" && <Fuego className={iconSize} />}
        {label === "nuevo" && <New className={iconSize} />}
        {label === "volvio" && <CameBack className={iconSize} />}
        {label === "regalo" && <IdealGift className={iconSize} />}
        {label === "elegido" && <OurSelection className={iconSize} />}
        {label === "limitada" && <LimitedEdition className={iconSize} />}

        <span
          className={`text-white text-xs font-Manrope font-light ${desktopScale ? "lg:text-sm" : ""}`}>
          {selected.label}
        </span>
      </div>
    </div>
  );
}
