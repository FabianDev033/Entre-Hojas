import { Promo } from "../../assets/icons";
import { storeMoney } from "../../utils/quantityOffer";

/** Cinta de oferta por cantidad en la tarjeta: "OFERTA 3 x $18.000". */
export default function OfferBadge({ quantity, price }: { quantity: number; price: number }) {
  return (
    <div className="w-full z-10">
      <div className="flex w-fit max-w-full items-center gap-1 rounded-r-sm bg-alt-dark px-2 py-1 text-white lg:px-3">
        <Promo aria-hidden="true" className="h-3 w-3 shrink-0 lg:h-4 lg:w-4" />
        <span className="font-Manrope text-xs font-light lg:text-sm">
          OFERTA {quantity} x {storeMoney.format(price)}
        </span>
      </div>
    </div>
  );
}
