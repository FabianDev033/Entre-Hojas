import { Orders as OrdersIcon } from "../../assets/icons";
import type { Order } from "../../contexts/OrdersContext";
import { orderMoney } from "./orderDisplay";

/** Contenido del aviso de orden nueva: número, cliente y total. Si el nombre es largo se corta el nombre, nunca el total. */
export default function NewOrderToast({ order }: { order: Order }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-plum text-bg-light">
        <OrdersIcon aria-hidden="true" className="h-6 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-Outfit text-base text-black">
          Nueva orden <span className="text-plum">#{order.id}</span>
        </p>
        <p className="flex font-Manrope text-sm text-black/70">
          <span className="truncate">{order.cliente.nombre}</span>
          <span className="shrink-0 whitespace-pre"> · {orderMoney.format(order.total)}</span>
        </p>
      </div>
    </div>
  );
}
