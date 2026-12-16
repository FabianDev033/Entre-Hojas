import axios from "axios";
import {
  DragDropProvider,
  DragOverlay,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/react";
import { useMemo, useRef, useState } from "react";
import { Skeleton, SkeletonStatus } from "../../Components/common";
import { toast } from "react-toastify";

import {
  CityChips,
  Column,
  Item,
  LiveStatus,
  MobileOrders,
} from "../../Components/orders";
import { countByCity, matchesCity } from "../../Components/orders/orderMeta";
import { useCityFilter } from "../../hooks/useOrderPrefs";
import { useIsDesktop } from "../../hooks/useMediaQuery";
import {
  moveOrder,
  statusIds,
  syncOrders,
} from "../../Components/orders/orderBoard";
import { Search } from "../../assets/icons";
import {
  useOrders,
  type OrderStatus,
  type OrdersByStatus,
} from "../../contexts/OrdersContext";

const findOrderStatus = (
  orders: OrdersByStatus,
  orderId: number,
): OrderStatus | null => {
  return (
    (Object.keys(orders) as OrderStatus[]).find((status) =>
      orders[status].some((order) => order.id === orderId),
    ) ?? null
  );
};

const getDraggedOrderId = (id: string | number | undefined) => {
  const value = String(id ?? "").replace("search-", "");
  const orderId = Number(value);
  return Number.isInteger(orderId) ? orderId : null;
};

export default function Orders() {
  const { allOrders, orders, isLoading, error, updateOrderStatus } =
    useOrders();
  const isSavingRef = useRef(false);
  const [search, setSearch] = useState("");
  const [isSearchDrag, setIsSearchDrag] = useState(false);
  const [ordersDnd, setOrdersDnd] = useState(orders);
  const [syncedOrders, setSyncedOrders] = useState(orders);
  const beforeDrag = useRef(orders);
  // Mientras se arrastra o se guarda una tarjeta, los cambios que llegan en vivo
  // esperan: aplicarlos movería la tarjeta que se tiene agarrada.
  const [isHoldingBoard, setIsHoldingBoard] = useState(false);
  const isDesktop = useIsDesktop();
  const [city, setCity] = useCityFilter();

  if (orders !== syncedOrders && !isHoldingBoard) {
    setSyncedOrders(orders);
    setOrdersDnd(syncOrders(ordersDnd, orders));
  }

  const searchResults = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return [];

    return allOrders.filter(
      (order) =>
        String(order.id).includes(query) ||
        order.cliente.nombre.toLocaleLowerCase().includes(query),
    );
  }, [allOrders, search]);

  const shown = useMemo(
    () =>
      Object.fromEntries(
        statusIds.map((status) => [
          status,
          ordersDnd[status].filter((order) => matchesCity(order, city)),
        ]),
      ) as OrdersByStatus,
    [ordersDnd, city],
  );
  const cityCounts = countByCity(Object.values(orders).flat());

  if (!isDesktop) return <MobileOrders />;

  if (isLoading) {
    return (
      <main className="h-svh w-full overflow-hidden bg-bg-dark px-6 pt-16 font-Manrope">
        <SkeletonStatus label="Cargando órdenes..." className="grid grid-cols-4 gap-6">
          {["En proceso", "Listo para envio", "Enviado", "Confirmado"].map((title) => (
            <div key={title} className="flex flex-col items-center gap-4">
              <span className="font-Outfit text-3xl text-black/40">{title}</span>
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-16 w-full rounded-md" />
              ))}
            </div>
          ))}
        </SkeletonStatus>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-svh bg-bg-dark p-6 font-Manrope text-cancel">
        {error}
      </main>
    );
  }

  const handleDragOver = (event: DragOverEvent) => {
    // React owns the preview too, so the DOM and the saved position agree.
    event.preventDefault();
    const { source, target } = event.operation;
    if (!source || !target) return;
    const orderId = getDraggedOrderId(source.id);
    const targetOrderId = getDraggedOrderId(target.id);
    const order = allOrders.find((item) => item.id === orderId);
    const nextStatus = statusIds.includes(target.id as OrderStatus)
      ? (target.id as OrderStatus)
      : targetOrderId === null
        ? null
        : findOrderStatus(ordersDnd, targetOrderId);
    if (!order || !nextStatus || orderId === targetOrderId) return;

    const destination = ordersDnd[nextStatus];
    const targetIndex = destination.findIndex(
      (item) => item.id === targetOrderId,
    );
    const currentIndex = destination.findIndex((item) => item.id === orderId);
    const y = event.operation.shape?.current.center.y;
    const below =
      y !== undefined && target.shape ? y > target.shape.center.y : false;
    let index = targetIndex;
    if (targetIndex === -1) {
      // Use the cards, not the column's midpoint, for gaps and empty space.
      const cards = Array.from(target.element?.children ?? []).filter(
        (card) => card.getAttribute("data-order-id") !== String(orderId),
      );
      index = cards.findIndex((card) => {
        const rect = card.getBoundingClientRect();
        return y !== undefined && y < rect.top + rect.height / 2;
      });
      if (index === -1) index = cards.length;
    } else if (currentIndex === -1 && below) {
      index += 1;
    }
    if (currentIndex === index) return;
    setOrdersDnd(moveOrder(ordersDnd, order, nextStatus, index));
  };

  const finishDrag = async (event: DragEndEvent) => {
    const previousOrders = beforeDrag.current;
    if (event.canceled || !event.operation.target) {
      setOrdersDnd(previousOrders);
      return;
    }

    const orderId = getDraggedOrderId(event.operation.source?.id);
    const nextStatus =
      orderId === null ? null : findOrderStatus(ordersDnd, orderId);
    if (!orderId || !nextStatus) return;
    const previousStatus = findOrderStatus(previousOrders, orderId);
    if (isSearchDrag) setSearch("");

    if (previousStatus === nextStatus) {
      return;
    }

    isSavingRef.current = true;
    try {
      await updateOrderStatus(orderId, nextStatus);
    } catch (error) {
      setOrdersDnd(previousOrders);
      // The API explains rejected moves (e.g. going back or reopening a cancelled order).
      const reason = axios.isAxiosError<{ error?: string }>(error)
        ? error.response?.data?.error
        : undefined;
      toast.error(
        reason
          ? `${reason} Se restauró su estado anterior.`
          : "No se pudo actualizar la orden. Se restauró su estado anterior.",
      );
    } finally {
      isSavingRef.current = false;
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    try {
      await finishDrag(event);
    } finally {
      setIsHoldingBoard(false);
    }
  };

  return (
    <main className="h-svh w-full bg-bg-dark flex flex-col gap-5 items-center overflow-hidden pt-4">
      <DragDropProvider
        onBeforeDragStart={(event) => {
          if (isSavingRef.current) event.preventDefault();
        }}
        onDragStart={(event) => {
          beforeDrag.current = ordersDnd;
          setIsHoldingBoard(true);
          setIsSearchDrag(
            String(event.operation.source?.id).startsWith("search-"),
          );
        }}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}>
        <DragOverlay
          className="fixed"
          dropAnimation={isSearchDrag ? null : undefined}>
          {(source) => (
            <Item
              id={source.id}
              index={0}
              order={allOrders.find(
                (order) => order.id === getDraggedOrderId(source.id),
              )}
              column="search">
              Orden
            </Item>
          )}
        </DragOverlay>
        <div className="relative z-10 mb-5 flex w-full justify-center">
        <div className="absolute right-6 top-0 flex h-10 items-center">
          <CityChips value={city} onChange={setCity} counts={cityCounts} />
        </div>
        <div className="mr-60 flex items-center gap-4">
          <div className="relative flex h-10 items-center py-2 px-4 bg-bg-light rounded-sm shadow-md border border-alt-dark">
            <input
              className="text-sm font-Manrope focus:outline-none"
              placeholder="Buscar ordenes"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <div className="w-11/12 h-full bg-transparent flex justify-center items-center rounded-r-md">
              <Search className="w-6 h-6 text-black" />
            </div>

            {search.trim() && (
              <div className="absolute top-full left-0 mt-2 w-80 max-h-96 overflow-y-auto rounded-sm border border-alt-dark bg-bg-light p-2 shadow-md">
                {searchResults.length > 0 ? (
                  searchResults.map((order, index) => (
                    <Item
                      key={`search-${order.id}`}
                      id={`search-${order.id}`}
                      index={index}
                      order={order}
                      column="search">
                      Orden #{order.id}
                    </Item>
                  ))
                ) : (
                  <p className="p-2 text-sm font-Manrope">
                    No encontramos órdenes.
                  </p>
                )}
              </div>
            )}
          </div>
          <LiveStatus />
        </div>
        </div>

        <section className="grid grid-cols-4 grid-rows-2 gap-3 w-full max-h-svh h-svh font-Outfit text-lg text-black">
          <div className="row-span-2 flex flex-col items-center max-h-[85vh] min-h-[85vh]">
            <h2 className="flex items-baseline gap-2 text-3xl">
              En proceso
              <span className="font-Manrope text-base text-black/50">{shown.pending.length}</span>
            </h2>

            <Column id="pending" empty={shown.pending.length === 0}>
              {shown.pending.map((order, index) => (
                <Item
                  key={order.id}
                  id={order.id}
                  index={index}
                  order={order}
                  column="pending">
                  Orden #{order.id}
                </Item>
              ))}
            </Column>
          </div>

          <div className="row-span-2 flex flex-col items-center relative max-h-[85vh] min-h-[85vh] after:content-[''] after:absolute after:h-[95%] after:border-l after:border-black after:-left-2">
            <h2 className="flex items-baseline gap-2 text-3xl">
              Listo para envío
              <span className="font-Manrope text-base text-black/50">{shown.ready.length}</span>
            </h2>

            <Column id="ready" empty={shown.ready.length === 0}>
              {shown.ready.map((order, index) => (
                <Item
                  key={order.id}
                  id={order.id}
                  index={index}
                  order={order}
                  column="ready">
                  Orden #{order.id}
                </Item>
              ))}
            </Column>
          </div>

          <div className="row-span-2 flex flex-col items-center relative max-h-[85vh] min-h-[85vh] after:content-[''] after:absolute after:h-[95%] after:border-l after:border-black after:-left-2 before:absolute before:h-[95%] before:border-l before:border-black before:-right-2">
            <h2 className="flex items-baseline gap-2 text-3xl">
              Enviado
              <span className="font-Manrope text-base text-black/50">{shown.shipped.length}</span>
            </h2>

            <Column id="shipped" empty={shown.shipped.length === 0}>
              {shown.shipped.map((order, index) => (
                <Item
                  key={order.id}
                  id={order.id}
                  index={index}
                  order={order}
                  column="shipped">
                  Orden #{order.id}
                </Item>
              ))}
            </Column>
          </div>

          <div className="max-h-[40vh] min-h-[40vh] flex flex-col items-center relative after:content-[''] after:absolute after:w-11/12 after:border-t after:border-black after:-bottom-2">
            <h2 className="flex items-baseline gap-2 text-3xl">
              Confirmado
              <span className="font-Manrope text-base text-black/50">{shown.confirmed.length}</span>
            </h2>

            <Column id="confirmed" empty={shown.confirmed.length === 0}>
              {shown.confirmed.map((order, index) => (
                <Item
                  key={order.id}
                  id={order.id}
                  index={index}
                  order={order}
                  column="confirmed">
                  Orden #{order.id}
                </Item>
              ))}
            </Column>
          </div>

          <div className="col-start-4 row-start-2 flex flex-col items-center max-h-[40vh] min-h-[40vh]">
            <h2 className="flex items-baseline gap-2 text-3xl">
              Cancelado
              <span className="font-Manrope text-base text-black/50">{shown.canceled.length}</span>
            </h2>

            <Column id="canceled" empty={shown.canceled.length === 0}>
              {shown.canceled.map((order, index) => (
                <Item
                  key={order.id}
                  id={order.id}
                  index={index}
                  order={order}
                  column="canceled">
                  Orden #{order.id}
                </Item>
              ))}
            </Column>
          </div>
        </section>
      </DragDropProvider>
    </main>
  );
}
