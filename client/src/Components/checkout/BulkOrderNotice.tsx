import { bulkOrderMessage, MAX_UNITS_PER_ORDER, MAX_UNITS_PER_PLANT } from "../../utils/orderLimits";
import WhatsappButton from "../common/WhatsappButton";

/** Reemplaza la compra online cuando el pedido pasa el tope: se coordina con la tienda. */
export default function BulkOrderNotice({ lines }: { lines: readonly { name: string; quantity: number }[] }) {
  return (
    <div role="status" className="flex flex-col gap-3 font-Manrope text-sm text-primary-darkest">
      <p>
        Online podés pedir hasta {MAX_UNITS_PER_PLANT} unidades de cada planta y {MAX_UNITS_PER_ORDER} en total. Los
        pedidos más grandes los coordinamos por WhatsApp.
      </p>
      <WhatsappButton message={bulkOrderMessage(lines)} className="flex w-full" />
    </div>
  );
}
