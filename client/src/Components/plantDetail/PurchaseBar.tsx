import { storeMoney } from "../../utils/quantityOffer";
import { AddToCartButton } from "../common";

interface PurchaseBarProps {
  quantity: number;
  /** Lo que sale la cantidad elegida, con descuento y oferta. */
  total: number;
  isFull: boolean;
  onAdd: () => void;
}

/**
 * Compra siempre a mano en celu y tablet. Ocupa el lugar del menú flotante, que
 * se esconde al ver `data-purchase-bar` (ver Footer); el carrito queda en el header.
 */
export default function PurchaseBar({ quantity, total, isFull, onAdd }: PurchaseBarProps) {
  return (
    <div
      data-purchase-bar
      className="fixed inset-x-0 bottom-0 z-20 rounded-t-3xl bg-bg-light px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(0,0,0,0.12)] sm:px-6 lg:hidden">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
        <div className="min-w-0 shrink-0 font-Manrope">
          <p className="text-xs leading-4 text-black/70">
            {quantity === 1 ? "1 unidad" : `${quantity} unidades`}
          </p>
          <p className="text-xl leading-7 font-medium text-black">{storeMoney.format(total)}</p>
        </div>
        <div className="min-w-0 max-w-80 flex-1 [&>*]:rounded-full">
          <AddToCartButton primary onAdd={onAdd} isFull={isFull} />
        </div>
      </div>
    </div>
  );
}
