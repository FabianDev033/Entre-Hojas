import axios from "axios";
import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { Arrow2, Search } from "../../assets/icons";
import LiveStatus from "./LiveStatus";
import { AdminListSkeleton } from "../common";
import PushPrompt from "./PushPrompt";
import { Logo } from "../../assets/images";
import {
  useOrders,
  type Order,
  type OrderStatus,
} from "../../contexts/OrdersContext";
import {
  mapsUrl,
  orderDate,
  orderMoney,
  paymentLabel,
  whatsappUrl,
  customerMessage,
  orderAddress,
} from "./orderDisplay";
import Notice from "../common/Notice";
import CityChips from "./CityChips";
import CopyMessage from "./CopyMessage";
import { cityShort, countByCity, matchesCity, orderCity, orderTime, statusBar } from "./orderMeta";
import { useCityFilter, useSeenOrders } from "../../hooks/useOrderPrefs";

type Tab = "pending" | "ready" | "shipped" | "history";

const tabs: { id: Tab; label: string }[] = [
  { id: "pending", label: "En proceso" },
  { id: "ready", label: "Listo" },
  { id: "shipped", label: "Enviado" },
  { id: "history", label: "Historial" },
];

/** Siguiente paso del flujo pendiente → listo → enviado → confirmado. */
const nextStep: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  pending: { status: "ready", label: "Marcar listo" },
  ready: { status: "shipped", label: "Marcar enviado" },
  shipped: { status: "confirmed", label: "Marcar confirmado" },
};

const statusLabel: Record<OrderStatus, string> = {
  pending: "En proceso",
  ready: "Listo",
  shipped: "Enviado",
  confirmed: "Confirmada",
  canceled: "Cancelada",
};

const outlineButton =
  "flex h-12 items-center justify-center rounded-lg border font-Manrope text-base transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum";

function OrderCard({
  order,
  status,
  isOpen,
  showNew,
  onToggle,
}: {
  order: Order;
  status: OrderStatus;
  isOpen: boolean;
  showNew: boolean;
  onToggle: () => void;
}) {
  const { updateOrderStatus } = useOrders();
  const [isSaving, setIsSaving] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const step = nextStep[status];
  const message = customerMessage(order, status);
  const whatsapp = whatsappUrl(order, message);
  const maps = mapsUrl(order);
  const panelId = `orden-${order.id}`;
  const city = orderCity(order);
  const time = orderTime(order);

  const changeStatus = async (next: OrderStatus) => {
    setIsSaving(true);
    try {
      await updateOrderStatus(order.id, next);
      toast.success(`Orden #${order.id}: ${statusLabel[next].toLowerCase()}.`);
    } catch (error) {
      const reason = axios.isAxiosError<{ error?: string }>(error)
        ? error.response?.data?.error
        : undefined;
      toast.error(reason ?? "No se pudo actualizar la orden.");
    } finally {
      setIsSaving(false);
      setConfirmCancel(false);
    }
  };

  return (
    <li className="relative overflow-hidden rounded-xl border border-black/20 bg-bg-light shadow-sm">
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${statusBar[status]}`} />
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        aria-label={`Orden ${order.id} de ${order.cliente.nombre}${showNew ? " (nueva)" : ""}`}
        onClick={onToggle}
        className="flex min-h-16 w-full cursor-pointer flex-col gap-1 py-3 pl-5 pr-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-plum">
        <span className="flex w-full items-center gap-2">
          {showNew && <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-plum" />}
          <span className="min-w-0 truncate font-Outfit text-xl text-black">{order.cliente.nombre}</span>
          <span className="ml-auto shrink-0 font-Outfit text-lg text-black">{orderMoney.format(order.total)}</span>
          <Arrow2
            aria-hidden="true"
            className={`h-4 w-4 shrink-0 text-black transition-transform ${isOpen ? "-rotate-90" : "rotate-90"}`}
          />
        </span>
        <span className="font-Manrope text-sm text-black/50">
          {[city && cityShort[city], time].filter(Boolean).join(" · ")}
        </span>
      </button>

      {isOpen && (
        <div id={panelId} className="flex animate-expand flex-col gap-4 border-t border-black/20 px-4 pb-4 pt-4 font-Manrope text-black">
          {(status === "confirmed" || status === "canceled") && (
            <span
              className={`w-fit rounded-full px-3 py-1 text-sm ${status === "confirmed" ? "bg-primary/60" : "bg-rose"}`}>
              {statusLabel[status]}
            </span>
          )}
          <ul className="flex flex-col gap-2 text-lg">
            {order.items.map((item) => (
              <li key={item.plantId}>
                x{item.cantidad} {[item.familia, item.nombre].filter(Boolean).join(" ")}
              </li>
            ))}
            {order.combos?.map((combo, index) => (
              <li key={`combo-${index}`}>
                x{combo.cantidad} {combo.nombre}
                <span className="block text-sm text-black/70">
                  {combo.plantas.map((plant) => `${plant.cantidad}× ${[plant.familia, plant.nombre].filter(Boolean).join(" ")}`).join(", ")}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-base text-black/70">{paymentLabel(order)}</p>
          <div className="flex flex-col gap-1">
            <p className="text-base">{orderAddress(order)}</p>
            {order.detalleUbicacion && (
              <p className="text-sm text-black/70">{order.detalleUbicacion}</p>
            )}
            <p className="flex items-center gap-2 text-sm">
              {order.cliente.telefono ?? "Sin teléfono"}
              <CopyMessage text={message} className="ml-auto h-8 text-sm" />
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {whatsapp ? (
              <a href={whatsapp} target="_blank" rel="noreferrer" className={`${outlineButton} border-primary-dark text-primary-dark`}>
                Contacto
              </a>
            ) : (
              <span className={`${outlineButton} border-black/20 text-black/40`}>Contacto</span>
            )}
            {maps ? (
              <a href={maps} target="_blank" rel="noreferrer" className={`${outlineButton} border-primary-dark text-primary-dark`}>
                Maps
              </a>
            ) : (
              <span className={`${outlineButton} border-black/20 text-black/40`}>Maps</span>
            )}
          </div>

          {step && !confirmCancel && (
            <div className="grid grid-cols-[1fr_auto] gap-4">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => changeStatus(step.status)}
                className={`${outlineButton} cursor-pointer border-primary-dark bg-primary text-ink disabled:opacity-60`}>
                {isSaving ? "Guardando..." : step.label}
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setConfirmCancel(true)}
                className={`${outlineButton} cursor-pointer border-plum px-6 text-plum disabled:opacity-60`}>
                Cancelar
              </button>
            </div>
          )}

          {confirmCancel && (
            <div className="flex flex-col gap-2 rounded-lg bg-rose/40 p-4" role="alert">
              <p className="text-sm">
                ¿Cancelar la orden #{order.id}? El stock de sus plantas vuelve a estar disponible.
              </p>
              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setConfirmCancel(false)}
                  className={`${outlineButton} cursor-pointer border-black/40`}>
                  No
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => changeStatus("canceled")}
                  className={`${outlineButton} cursor-pointer border-cancel bg-cancel text-bg-light disabled:opacity-60`}>
                  Sí, cancelar
                </button>
              </div>
            </div>
          )}

          <p className="flex justify-between text-base text-black/70">
            <span>#{order.id}</span>
            <span>{orderDate(order)}</span>
          </p>
        </div>
      )}
    </li>
  );
}

/** Órdenes del panel en celular y tablet: pestañas por estado y lista desplegable. */
export default function MobileOrders() {
  const { allOrders, orders, isLoading, error } = useOrders();
  const [tab, setTab] = useState<Tab>("pending");
  const [search, setSearch] = useState("");
  // En el encabezado entra uno desplegado a la vez: el buscador o los controles de aviso.
  const [header, setHeader] = useState<"search" | "status">("search");
  const searchInput = useRef<HTMLInputElement>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [city, setCity] = useCityFilter();
  const { isNew, markSeen } = useSeenOrders();

  const statusOf = useMemo(() => {
    const map = new Map<number, OrderStatus>();
    (Object.keys(orders) as OrderStatus[]).forEach((status) =>
      orders[status].forEach((order) => map.set(order.id, status)),
    );
    return map;
  }, [orders]);

  const query = search.trim().toLocaleLowerCase();
  const visible = query
    ? allOrders.filter(
        (order) =>
          String(order.id).includes(query) ||
          order.cliente.nombre.toLocaleLowerCase().includes(query),
      )
    : inTab(tab).filter((order) => matchesCity(order, city));

  function inTab(id: Tab) {
    return id === "history"
      ? [...orders.confirmed, ...orders.canceled].sort((a, b) => b.id - a.id)
      : orders[id];
  }
  const count = (id: Tab) => inTab(id).filter((order) => matchesCity(order, city)).length;
  const cityCounts = countByCity(Object.values(orders).flat());

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pt-4 sm:px-6">
      <header className="flex items-center gap-3">
        <Link to="/admin" aria-label="Ir al inicio del panel" className="shrink-0">
          <img src={Logo} alt="" className="size-12 min-[400px]:size-16" />
        </Link>
        {header === "search" ? (
          <label className="relative flex min-w-0 flex-1 items-center">
            <span className="sr-only">Buscar órdenes</span>
            <Search aria-hidden="true" className="pointer-events-none absolute left-4 h-5 w-5 text-black/60" />
            <input
              ref={searchInput}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar órdenes"
              className="h-12 w-full rounded-xl border border-plum/60 bg-bg-light pl-12 pr-3 font-Manrope text-base text-black placeholder:text-black/50 focus:outline-none focus:ring-2 focus:ring-plum/30"
            />
          </label>
        ) : (
          <button
            type="button"
            onClick={() => {
              setHeader("search");
              // El input aparece en el próximo render.
              requestAnimationFrame(() => searchInput.current?.focus());
            }}
            aria-label={query ? `Buscar órdenes (filtrando por "${search.trim()}")` : "Buscar órdenes"}
            className={`ml-auto flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-plum/60 text-black/60 ${
              query ? "bg-mauve" : "bg-bg-light"
            }`}>
            <Search aria-hidden="true" className="h-5 w-5" />
          </button>
        )}
        <LiveStatus compact collapsed={header === "search"} onExpand={() => setHeader("status")} />
      </header>

      <PushPrompt />

      {!query && (
        <div role="tablist" aria-label="Estado" className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {tabs.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => {
                setTab(id);
                setOpenId(null);
              }}
              className={`h-12 shrink-0 cursor-pointer rounded-full border border-black/60 px-6 font-Outfit text-lg text-black transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum ${tab === id ? "bg-mauve" : ""}`}>
              {label} {count(id)}
            </button>
          ))}
        </div>
      )}

      {!query && (
        <div className="-mt-4 flex justify-end">
          <CityChips value={city} onChange={setCity} counts={cityCounts} />
        </div>
      )}

      {isLoading && <AdminListSkeleton label="Cargando órdenes..." rows={5} />}
      {error && <Notice>{error}</Notice>}

      {!isLoading && !error && (
        <ul className="flex flex-col gap-4">
          {visible.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              status={statusOf.get(order.id) ?? "pending"}
              isOpen={openId === order.id}
              showNew={statusOf.get(order.id) === "pending" && isNew(order)}
              onToggle={() => {
                if (openId !== order.id) markSeen(order.id);
                setOpenId((current) => (current === order.id ? null : order.id));
              }}
            />
          ))}
          {visible.length === 0 && (
            <li className="py-8 text-center font-Manrope text-black/60">
              {query ? "No encontramos órdenes." : "No hay órdenes acá."}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
