import { Orders as OrdersIcon } from "../../assets/icons";
import type { Order } from "../../contexts/OrdersContext";
import { orderMoney, paymentLabel } from "./orderDisplay";

/** Contenido del aviso de orden nueva: número, cliente, total y medio de pago. */
export default function NewOrderToast({ order }: { order: Order }) {
  return (
    <div className="flex items-center gap-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-plum text-bg-light">
        <OrdersIcon aria-hidden="true" className="h-6 w-5" />
      </span>
      <div className="min-w-0">
        <p className="font-Outfit text-base text-black">
          Nueva orden <span className="text-plum">#{order.id}</span>
        </p>
        <p className="truncate font-Manrope text-sm text-black/70">
          {order.cliente.nombre} · {orderMoney.format(order.total)} · {paymentLabel(order)}
        </p>
      </div>
    </div>
  );
}
