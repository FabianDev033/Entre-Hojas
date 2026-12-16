import { useState, type ReactNode } from "react";
import {
  getOrderStatus,
  type OrderCombo,
  type OrderStatus,
} from "../../contexts/OrdersContext";
import { useSeenOrders } from "../../hooks/useOrderPrefs";
import { cityShort, orderCity, orderPlace, orderTime, statusBar } from "./orderMeta";
import { useSortable } from "@dnd-kit/react/sortable";

import { Location, Phone } from "../../assets/icons";
import {
  mapsUrl as getMapsUrl,
  orderDate,
  paymentLabel,
  whatsappUrl as getWhatsappUrl,
  orderAddress,
} from "./orderDisplay";

type ItemProps = {
  id: string | number;
  children: ReactNode;
  index: number;
  column?: string;
  order?: Order;
};

export type OrderItem = {
  plantId: number;
  nombre: string;
  familia: string | null;
  cantidad: number;
  precioUnitario: number;
  /** Packs cobrados a precio de oferta por cantidad (0 = sin oferta). */
  packs?: number;
  /** Lo que se descontó por la oferta. */
  descuento?: number;
  subtotal: number;
};
export type OrderCustomer = { nombre: string; telefono: string | null };
export type PaymentMethod = "transferencia" | "mercado_pago" | "efectivo";
export type Order = {
  id: number;
  fecha: string | null;
  estado: string | null;
  total: number;
  clientes_id: number;
  direccion: string | null;
  detalleUbicacion: string | null;
  latitud: number | null;
  longitud: number | null;
  medioPago: PaymentMethod | null;
  cliente: OrderCustomer;
  items: OrderItem[];
  combos?: OrderCombo[];
};

const currencyFormatter = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

export default function Item({ id, index, column, order }: ItemProps) {
  const { ref, isDragging, handleRef } = useSortable({
    id,
    index,
    type: "item",
    accept: column === "search" ? [] : "item",
    group: column,
  });
  const [open, setOpen] = useState(false);
  const { isNew, markSeen } = useSeenOrders();

  const displayPaymentMethod = paymentLabel(order);
  const whatsappUrl = getWhatsappUrl(order);
  const mapsUrl = getMapsUrl(order);
  const address = orderAddress(order);
  const displayDate = orderDate(order);

  const status: OrderStatus =
    column && column in statusBar ? (column as OrderStatus) : getOrderStatus(order?.estado ?? null);
  const city = order ? orderCity(order) : null;
  const place = order ? orderPlace(order) : "";
  const time = order ? orderTime(order) : "";
  const showNew = !!order && status === "pending" && isNew(order);

  const toggle = () => {
    if (!open && order) markSeen(order.id);
    setOpen((previous) => !previous);
  };

  return (
    <div
      ref={ref}
      data-order-id={order?.id}
      data-dragging={isDragging}
      className={`group relative mb-3 flex flex-col overflow-hidden rounded-md border border-black/20 bg-bg-light shadow-sm transition-colors hover:bg-[color-mix(in_oklab,var(--color-bg-light)_94%,var(--color-black))] ${
        isDragging ? "opacity-50" : ""
      }`}>
      {/* La barra de color dice el estado; esa franja es también de donde se agarra para arrastrar. */}
      <div
        ref={handleRef}
        aria-hidden="true"
        className="absolute inset-y-0 left-0 z-10 w-4 cursor-grab">
        <span className={`absolute inset-y-0 left-0 w-1 ${statusBar[status]}`} />
      </div>
      <button
        type="button"
        aria-label={`${open ? "Contraer" : "Expandir"} orden ${order?.id ?? ""}${showNew ? " (nueva)" : ""}`}
        aria-expanded={open}
        onClick={toggle}
        className="flex w-full cursor-pointer flex-col gap-1 py-3 pl-5 pr-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-dark">
        <span className="flex w-full items-center gap-2">
          {showNew && <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-plum" />}
          <span className="min-w-0 truncate font-Outfit text-base">{order?.cliente.nombre}</span>
          <span className="ml-auto shrink-0 font-Outfit text-base">
            {currencyFormatter.format(order?.total ?? 0)}
          </span>
        </span>
        <span className="flex min-w-0 items-center gap-1 font-Manrope text-xs text-black/60">
          {city && (
            <span className="mr-1 shrink-0 rounded-full bg-bg-darker/70 px-2 leading-5 text-black/80">
              {cityShort[city]}
            </span>
          )}
          <span className="shrink-0">#{order?.id}</span>
          {place && <span className="min-w-0 truncate">· {place}</span>}
          {time && <span className="ml-auto shrink-0 pl-2">{time}</span>}
        </span>
      </button>

      {open && (
        <div className="w-full animate-expand pb-3 pl-5 pr-3 font-Manrope text-xs font-light text-black sm:text-sm">
          <div className="border-t border-black/30 pt-3">
            <div className="grid grid-cols-2 gap-3">
            <section className="min-w-0 flex flex-col gap-3">
              <h3 className="font-normal uppercase text-black">Entrega</h3>
              {mapsUrl ? (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Abrir dirección en Maps: ${address}`}
                  className="flex items-center gap-2 hover:text-secondary focus-visible:outline-2 focus-visible:outline-primary-dark">
                  <Location className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="flex min-w-0 flex-col">
                    <span className="break-words">{address}</span>
                    {order?.detalleUbicacion && (
                      <span className="break-words">
                        {order.detalleUbicacion}
                      </span>
                    )}
                  </span>
                </a>
              ) : (
                <div className="flex items-center gap-2">
                  <Location className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="flex min-w-0 flex-col">
                    <span className="break-words">{address}</span>
                    {order?.detalleUbicacion && (
                      <span className="break-words">
                        {order.detalleUbicacion}
                      </span>
                    )}
                  </span>
                </div>
              )}

              {whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Contactar al ${order?.cliente.telefono ?? "cliente"} por WhatsApp`}
                  className="flex items-center gap-2 break-words hover:text-secondary focus-visible:outline-2 focus-visible:outline-primary-dark">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{order?.cliente.telefono}</span>
                </a>
              ) : (
                <div className="flex items-center gap-2">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="break-words">
                    {order?.cliente.telefono ?? "Sin teléfono"}
                  </span>
                </div>
              )}
            </section>

            <section className="min-w-0 flex flex-col gap-3">
              <h3 className="font-normal uppercase text-black">Pedido</h3>
              {order?.items.map((plant) => (
                <div
                  key={plant.plantId}
                  className="flex min-w-0 items-start gap-2">
                  <span
                    style={{ backgroundColor: "var(--bg4)" }}
                    className="inline-flex min-w-8 shrink-0 items-center justify-center rounded-md border border-black/60 px-2 py-1">
                    x{plant.cantidad}
                  </span>
                  <span className="wrap-break-word">
                    {[plant.familia, plant.nombre].filter(Boolean).join(" ")}
                  </span>
                </div>
              ))}
              {order?.combos?.map((combo, index) => (
                <div key={`combo-${index}`} className="flex min-w-0 items-start gap-2">
                  <span
                    style={{ backgroundColor: "var(--bg4)" }}
                    className="inline-flex min-w-8 shrink-0 items-center justify-center rounded-md border border-black/60 px-2 py-1">
                    x{combo.cantidad}
                  </span>
                  <span className="wrap-break-word">
                    {combo.nombre}
                    <span className="block text-xs text-black/70">
                      {combo.plantas.map((plant) => `${plant.cantidad}× ${[plant.familia, plant.nombre].filter(Boolean).join(" ")}`).join(", ")}
                    </span>
                  </span>
                </div>
              ))}
            </section>
          </div>

            <div className="mt-3 border-t border-black/30 pt-3">
              <div className="flex flex-wrap justify-between gap-x-2 gap-y-1 text-black/80">
                <span>{displayPaymentMethod}</span>
                <time>{displayDate}</time>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
