import axios from "axios";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { LeafCategory, AcceptMini, IdealGift, Share, Wallet, Location, User } from "../../assets/icons";
import { Whatsapp } from "../../assets/images";
import { familyIcon } from "../../utils/familyIcon";
import { sharePage } from "../../utils/sharePage";
import { whatsappLink } from "../../utils/storeContact";
import OrderSuggestions from "../../Components/mainLayout/OrderSuggestions";
import { API_BASE_URL } from "../../utils/apiBaseUrl";
import { OrderSkeleton } from "../../Components/common";
import { shortAddress } from "../../utils/location";

interface OrderItem {
  plantId: number;
  nombre: string;
  familia: string | null;
  cantidad: number;
  /** Ahorro por oferta por cantidad. */
  descuento?: number;
  subtotal: number;
}

interface OrderCombo {
  comboId: number;
  nombre: string;
  cantidad: number;
  subtotal: number;
  /** Unidades de cada planta para todos los combos de la línea. */
  plantas: { plantId: number; nombre: string; familia: string | null; cantidad: number }[];
}

interface OrderData {
  id: number;
  fecha?: string;
  estado?: "pendiente" | "listo" | "enviado" | "confirmado" | "cancelado";
  medioPago?: "transferencia" | "mercado_pago" | "efectivo" | null;
  total: number;
  direccion: string | null;
  cliente: {
    nombre: string;
    telefono: string | null;
  };
  items: OrderItem[];
  combos?: OrderCombo[];
}

const paymentLabels = { transferencia: "Transferencia", mercado_pago: "Mercado Pago", efectivo: "Efectivo" } as const;

function formatMoney(value: number) {
  return `$ ${Math.round(value).toLocaleString("es-AR")}`;
}

function WhatsappButton({ orderId, className }: { orderId: number; className: string }) {
  return (
    <a
      href={whatsappLink(`¡Hola! Hice el pedido #${orderId} en Entre Hojas.`)}
      target="_blank"
      rel="noreferrer"
      className={`items-center justify-center gap-2 rounded-full bg-primary-dark px-6 py-3 font-Manrope text-base text-white transition-colors hover:bg-primary-darkest ${className}`}>
      <img src={Whatsapp} alt="" className="size-5 rounded-full" />
      Escribir por WhatsApp
    </a>
  );
}

export default function Order() {
  const { trackingCode } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState<OrderData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    const loadOrder = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await axios.get<OrderData>(
          `${API_BASE_URL}/api/ordenes/seguimiento/${encodeURIComponent(trackingCode ?? "")}`,
          { signal: controller.signal },
        );
        if (!controller.signal.aborted) setOrder(response.data);
      } catch (requestError) {
        if (!axios.isCancel(requestError) && !controller.signal.aborted) {
          setError("No pudimos encontrar esta orden o cargar sus datos.");
          setOrder(null);
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    if (!trackingCode) return () => controller.abort();

    void loadOrder();
    return () => controller.abort();
  }, [trackingCode]);

  if (trackingCode && isLoading) {
    return (
      <main className="flex min-h-[calc(100svh-3rem)] flex-col items-center px-4 pb-24 pt-6 sm:px-6 sm:pt-8">
        <OrderSkeleton />
      </main>
    );
  }

  if (!trackingCode || isLoading || error || !order) {
    return (
      <main className="flex min-h-[calc(100svh-3rem)] items-center justify-center px-4 font-Manrope text-black">
        <p
          role={!trackingCode || error ? "alert" : "status"}
          className={`rounded-2xl bg-[#fff] px-6 py-4 text-center shadow-md ${error || !trackingCode ? "text-cancel" : ""}`}>
          {!trackingCode
            ? "El identificador de la orden no es válido."
            : isLoading
              ? "Cargando orden..."
              : (error ?? "No se encontró la orden.")}
        </p>
      </main>
    );
  }

  const displayAddress = shortAddress(order.direccion) || null;
  const title = order.estado === "cancelado" ? "Pedido cancelado" : "¡Recibimos tu pedido!";
  const payment = order.medioPago ? paymentLabels[order.medioPago] : null;
  const date = order.fecha ? new Date(order.fecha).toLocaleDateString("es-AR", { day: "numeric", month: "short" }) : "";

  return (
    <main className="relative flex min-h-[calc(100svh-3rem)] flex-col items-center px-4 pb-28 pt-6 text-black sm:px-6 sm:pt-8">
      {/* Ticket en dos partes con las muescas recortadas de verdad, para que se vean las hojas de atrás.
          La sombra va como filtro porque sigue el recorte. */}
      <article className="relative z-10 w-full max-w-2xl animate-fade-in drop-shadow-md">
        <section className="ticket-top flex flex-col items-center px-5 pb-6 pt-6 text-center sm:px-8 sm:pt-8">
          <div className="flex size-14 items-center justify-center rounded-full bg-primary-dark text-white">
            <AcceptMini />
          </div>
          <h1 className="mt-3 font-Outfit text-2xl font-semibold text-primary-darkest sm:text-3xl">{title}</h1>
          <p className="mt-1 font-Manrope text-sm text-primary-darkest/60">Pedido #{order.id} · {date}</p>
          {order.estado === "pendiente" && (
            <p className="mt-3 max-w-sm font-Manrope text-base text-primary-darkest">
              {order.cliente.telefono
                ? "Te escribimos por WhatsApp para coordinar la entrega."
                : "Escribinos por WhatsApp para coordinar la entrega."}{" "}
              Pagás al recibir.
            </p>
          )}
          {/* Hasta lg va acá arriba: al pie lo tapaba el menú de abajo. */}
          <WhatsappButton orderId={order.id} className="mt-4 flex w-full sm:w-auto lg:hidden" />
        </section>

        <div className="ticket-bottom">
          <div className="mx-3 border-t-4 border-bg-order" />

          <section aria-labelledby="order-summary" className="px-5 py-5 sm:px-8 sm:py-6">
            <h2 id="order-summary" className="mb-3 font-Outfit text-lg font-semibold text-primary-darkest">Tu pedido</h2>
            <ul className="divide-y divide-bg-darker">
              {order.items.map((item) => {
                const icon = item.familia ? familyIcon(item.familia) : undefined;
                return (
                  <li key={item.plantId} className="flex items-center gap-3 py-3 first:pt-0">
                    <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-bg-dark text-primary-dark">
                      {icon ? <img src={icon} alt="" className="size-12 object-contain" /> : <LeafCategory aria-hidden="true" className="size-8" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-Manrope text-sm font-medium leading-snug text-primary-darkest sm:text-base">
                        {[item.familia, item.nombre].filter(Boolean).join(" ")}
                      </p>
                      <p className="font-Manrope text-sm text-primary-darkest/60">× {item.cantidad}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-Outfit text-base font-semibold text-primary-darkest">{formatMoney(item.subtotal)}</p>
                      {(item.descuento ?? 0) > 0 && <p className="font-Manrope text-xs text-alt-dark">−{formatMoney(item.descuento ?? 0)}</p>}
                    </div>
                  </li>
                );
              })}
              {(order.combos ?? []).map((combo) => (
                <li key={`combo-${combo.comboId}`} className="flex items-center gap-3 py-3 first:pt-0">
                  <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-alt-dark/15 text-alt-dark">
                    <IdealGift aria-hidden="true" className="size-8" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-Manrope text-sm font-medium text-primary-darkest sm:text-base">{combo.nombre}</p>
                    <p className="font-Manrope text-sm text-primary-darkest/60">× {combo.cantidad}</p>
                  </div>
                  <p className="shrink-0 font-Outfit text-base font-semibold text-primary-darkest">{formatMoney(combo.subtotal)}</p>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex items-center justify-between border-t border-bg-darker pt-3 font-Outfit font-semibold text-primary-darkest">
              <span className="text-lg">Total</span>
              <span className="text-2xl">{formatMoney(order.total)}</span>
            </div>
          </section>

          <section className="grid gap-3 border-t-4 border-dashed border-bg-order px-5 py-5 font-Manrope text-sm text-primary-darkest sm:grid-cols-3 sm:px-8 sm:text-base">
            {payment && (
              <div className="flex items-start gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/20 text-primary-dark"><Wallet className="size-4" /></span>
                <span className="pt-1">{payment}</span>
              </div>
            )}
            {displayAddress && (
              <div className="flex items-start gap-3 sm:col-span-2">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/20 text-primary-dark"><Location className="size-4" /></span>
                <span className="break-words pt-1">{displayAddress}</span>
              </div>
            )}
            <div className="flex items-start gap-3 sm:col-span-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/20 text-primary-dark"><User className="size-4" /></span>
              <span className="pt-1">{order.cliente.nombre}{order.cliente.telefono ? ` · ${order.cliente.telefono}` : ""}</span>
            </div>
          </section>
        </div>
      </article>

      <div className="mt-6 flex w-full max-w-2xl flex-col gap-3 sm:flex-row">
        <WhatsappButton orderId={order.id} className="hidden flex-1 lg:flex" />
        <button
          type="button"
          onClick={() => void sharePage({ title: `Pedido #${order.id} · Entre Hojas` })}
          className="flex items-center justify-center gap-2 rounded-full bg-[#fff] px-6 py-3 font-Manrope text-base text-primary-darkest shadow-sm transition-colors hover:bg-bg-dark">
          <Share className="size-5" />
          Guardar link
        </button>
      </div>

      <OrderSuggestions
        plantIds={order.items.map((item) => item.plantId)}
        comboIds={(order.combos ?? []).map((combo) => combo.comboId)}
      />

      <button type="button" onClick={() => navigate("/")} className="mt-5 font-Manrope text-sm text-primary-darkest/70 underline-offset-4 hover:underline">
        Seguir comprando
      </button>
    </main>
  );
}
