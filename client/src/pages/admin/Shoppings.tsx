import { useEffect, useRef, useState } from "react";
import { AdminListSkeleton } from "../../Components/common";
import { Link, useLocation } from "react-router-dom";
import {
  MiniAdd,
  Arrow2,
  Calendar,
  Pen,
  Search,
  Trash,
} from "../../assets/icons";
import { useDashboardStats } from "../../contexts/DashboardStatsContext";
import { useIsDesktop } from "../../hooks/useMediaQuery";
import {
  itemSubtotal,
  purchaseDate,
  purchaseError,
  purchaseMoney,
  purchasesApi,
  purchaseTypes,
  todayDate,
  type Purchase,
} from "../../utils/purchases";

type Period = "month" | "previous" | "all" | "custom";
const inputClass =
  "rounded-sm border border-black/40 bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-alt/40";

function monthRange(previous = false) {
  const [year, month] = todayDate().split("-").map(Number);
  const start = new Date(Date.UTC(year, month - 1 - Number(previous), 1));
  const end = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0),
  );
  return {
    desde: start.toISOString().slice(0, 10),
    hasta: end.toISOString().slice(0, 10),
  };
}

export default function Shoppings() {
  const location = useLocation();
  const navigation = location.state as {
    message?: string;
    fecha?: string;
  } | null;
  const { refreshStats } = useDashboardStats();
  const [period, setPeriod] = useState<Period>(() =>
    navigation?.fecha &&
    navigation.fecha.slice(0, 7) !== todayDate().slice(0, 7)
      ? "custom"
      : "month",
  );
  const [customFrom, setCustomFrom] = useState(
    navigation?.fecha ?? monthRange().desde,
  );
  const [customTo, setCustomTo] = useState(
    navigation?.fecha ?? monthRange().hasta,
  );
  const [search, setSearch] = useState("");
  const [includeCancelled, setIncludeCancelled] = useState(false);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState(navigation?.message ?? "");
  const [expanded, setExpanded] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [target, setTarget] = useState<Purchase | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const isDesktop = useIsDesktop();
  const [showFilters, setShowFilters] = useState(false);
  const range: { desde?: string; hasta?: string } =
    period === "all"
      ? {}
      : period === "custom"
        ? { desde: customFrom, hasta: customTo }
        : monthRange(period === "previous");
  const { desde, hasta } = range;
  const validRange =
    period !== "custom" || Boolean(desde && hasta && desde <= hasta);

  useEffect(() => {
    if (!validRange) return;
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const { data } = await purchasesApi.get<Purchase[]>("/compras", {
          params: { desde, hasta },
          signal: controller.signal,
        });
        if (!controller.signal.aborted) setPurchases(data);
      } catch (loadError) {
        if (!controller.signal.aborted)
          setError(
            purchaseError(loadError, "No se pudieron cargar las compras."),
          );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [desde, hasta, validRange, attempt]);

  const active = purchases.filter((purchase) => !purchase.anulada);
  const total =
    active.reduce(
      (sum, purchase) => sum + Math.round(purchase.total * 100),
      0,
    ) / 100;
  const normalize = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("es");
  const query = normalize(search.trim());
  const visible = purchases.filter(
    (purchase) =>
      (includeCancelled || !purchase.anulada) &&
      normalize(
        [
          purchase.id,
          purchase.proveedor,
          purchase.observaciones,
          ...purchase.items.flatMap((item) => [
            item.descripcion,
            item.plantaFamilia ?? "",
          ]),
        ].join(" "),
      ).includes(query),
  );
  const periodLabel =
    period === "month"
      ? "Este mes"
      : period === "previous"
        ? "Mes pasado"
        : period === "all"
          ? "Todo el historial"
          : `${purchaseDate(customFrom)} al ${purchaseDate(customTo)}`;
  const ready = !loading && !error && validRange;
  const askCancel = (purchase: Purchase) => {
    setTarget(purchase);
    setCancelError(null);
    dialog.current?.showModal();
  };
  const cancelPurchase = async () => {
    if (!target || cancelling) return;
    setCancelling(true);
    setCancelError(null);
    try {
      const { data } = await purchasesApi.post<Purchase>(
        `/compras/${target.id}/anular`,
        { version: target.version },
      );
      setPurchases((current) =>
        current.map((purchase) => (purchase.id === data.id ? data : purchase)),
      );
      setMessage(`Compra #${data.id} anulada.`);
      void refreshStats();
      dialog.current?.close();
    } catch (cancelFailure) {
      setCancelError(
        purchaseError(cancelFailure, "No se pudo anular la compra."),
      );
    } finally {
      setCancelling(false);
    }
  };


  const cancelDialog = (
        <dialog
          ref={dialog}
          aria-labelledby="cancel-purchase-title"
          onCancel={(event) => {
            if (cancelling) event.preventDefault();
          }}
          className="fixed inset-0 m-auto w-[min(92vw,30rem)] rounded-md bg-bg-light p-6 text-black shadow-xl animate-pop-in backdrop:animate-fade-in backdrop:bg-black/40">
          <h2 id="cancel-purchase-title" className="font-Outfit text-2xl">
            Anular compra #{target?.id}
          </h2>
          <p className="mt-3 text-sm">
            La compra se conservará en el historial y dejará de contar en el total
            comprado.
            {target?.stockAplicado
              ? " Se descontarán del stock las plantas ingresadas. Si no hay unidades suficientes, la operación se cancelará."
              : " Esta compra es anterior al stock automático; el inventario no se modificará."}
          </p>
          {cancelError && (
            <p role="alert" className="mt-3 text-sm text-cancel">
              {cancelError}
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-4">
            <button
              type="button"
              disabled={cancelling}
              onClick={() => void cancelPurchase()}
              className="rounded-sm bg-cancel px-4 py-2 text-white cursor-pointer disabled:opacity-50">
              {cancelling ? "Anulando..." : "Anular compra"}
            </button>
            <button
              type="button"
              disabled={cancelling}
              onClick={() => dialog.current?.close()}
              className="text-alt-dark cursor-pointer disabled:opacity-50">
              Volver
            </button>
          </div>
        </dialog>
  );

  if (!isDesktop) {
    const months = new Map<string, Purchase[]>();
    visible.forEach((purchase) => {
      const key = purchase.fecha.slice(0, 7);
      months.set(key, [...(months.get(key) ?? []), purchase]);
    });
    const monthLabel = (key: string) => {
      const [year, month] = key.split("-").map(Number);
      return new Date(year, month - 1, 1)
        .toLocaleDateString("es-AR", { month: "long", year: "numeric" })
        .replace(" de ", " ")
        .toLocaleUpperCase("es");
    };
    const dayParts = (fecha: string) => {
      const [year, month, day] = fecha.split("-").map(Number);
      return {
        day: String(day),
        month: new Date(year, month - 1, day)
          .toLocaleDateString("es-AR", { month: "short" })
          .replace(".", ""),
      };
    };
    const selected = visible.find((purchase) => purchase.id === expanded) ?? null;

    return (
      <main className="min-h-svh bg-bg-dark px-4 pt-4 font-Manrope text-black sm:px-6">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
          <section
            aria-label="Resumen del período"
            className="flex flex-col gap-2 rounded-3xl bg-linear-to-br from-plum to-plum-dark p-6 text-bg-light shadow-md">
            <div className="flex items-baseline justify-between gap-4 font-Outfit">
              <h1 className="text-lg">Total comprado</h1>
              <span className="text-base">
                {ready ? `${active.length} ${active.length === 1 ? "compra" : "compras"}` : "—"}
              </span>
            </div>
            <p className="break-words text-4xl tabular-nums">
              {ready ? purchaseMoney(total) : "—"}
            </p>
            <p className="text-base text-bg-light/80">
              {periodLabel} · Excluye anuladas
            </p>
            <Link
              to="/admin/Compras/nueva"
              className="mt-4 flex h-12 items-center justify-center gap-2 rounded-xl bg-teal font-Outfit text-lg text-black shadow-sm transition hover:bg-teal/90">
              <MiniAdd aria-hidden="true" className="h-5 w-5" />
              Nueva compra
            </Link>
          </section>

          <div className="flex gap-4">
            <label className="relative flex min-w-0 flex-1 items-center">
              <Search aria-hidden="true" className="pointer-events-none absolute left-4 h-5 w-5" />
              <input
                aria-label="Buscar compras"
                type="search"
                placeholder="Buscar compras"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="h-12 w-full rounded-xl border border-black/30 bg-transparent pl-12 pr-4 text-base focus:outline-none focus:ring-2 focus:ring-plum/30"
              />
            </label>
            <button
              type="button"
              aria-label="Elegir período"
              aria-expanded={showFilters}
              onClick={() => setShowFilters((value) => !value)}
              className={`flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-black/30 transition ${showFilters ? "bg-mauve" : "hover:bg-mauve/40"}`}>
              <Calendar aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>

          {showFilters && (
            <div className="flex flex-col gap-4 rounded-2xl bg-bg-light p-4 shadow-sm">
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["month", "Este mes"],
                    ["previous", "Mes pasado"],
                    ["all", "Todo"],
                    ["custom", "Elegir fechas"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={period === value}
                    onClick={() => setPeriod(value)}
                    className={`h-12 cursor-pointer rounded-full border border-black/40 text-base ${period === value ? "bg-mauve" : ""}`}>
                    {label}
                  </button>
                ))}
              </div>
              {period === "custom" && (
                <div className="grid grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1 text-sm">
                    Desde
                    <input type="date" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} className={`${inputClass} h-12`} />
                  </label>
                  <label className="flex flex-col gap-1 text-sm">
                    Hasta
                    <input type="date" value={customTo} onChange={(event) => setCustomTo(event.target.value)} className={`${inputClass} h-12`} />
                  </label>
                  {!validRange && (
                    <p role="alert" className="col-span-2 text-sm text-cancel">
                      "Desde" tiene que ser anterior o igual a "hasta".
                    </p>
                  )}
                </div>
              )}
              <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={includeCancelled}
                  onChange={(event) => setIncludeCancelled(event.target.checked)}
                  className="h-4 w-4 accent-alt-dark"
                />
                Mostrar anuladas
              </label>
            </div>
          )}

          {message && <p role="status" className="text-sm text-primary-dark">{message}</p>}

          {loading && validRange ? (
            <AdminListSkeleton label="Cargando compras..." rows={5} />
          ) : error ? (
            <div role="alert">
              <p className="text-cancel">{error}</p>
              <button type="button" onClick={() => setAttempt((value) => value + 1)} className="mt-2 cursor-pointer text-alt-dark underline">
                Reintentar
              </button>
            </div>
          ) : (
            validRange &&
            (visible.length === 0 ? (
              <p className="py-8 text-center text-black/60">
                {search.trim() ? "No hay compras que coincidan." : "No hay compras en este período."}
              </p>
            ) : (
              <div className="flex flex-col gap-6">
                {[...months.entries()].map(([key, monthPurchases]) => (
                  <section key={key} className="flex flex-col gap-2">
                    <h2 className="flex justify-between text-base text-black/70">
                      <span>{monthLabel(key)}</span>
                      <span className="tabular-nums">
                        {purchaseMoney(
                          monthPurchases
                            .filter((purchase) => !purchase.anulada)
                            .reduce((sum, purchase) => sum + purchase.total, 0),
                        )}
                      </span>
                    </h2>
                    <ul className="flex flex-col">
                      {monthPurchases.map((purchase) => {
                        const { day, month } = dayParts(purchase.fecha);
                        return (
                          <li key={purchase.id}>
                            <button
                              type="button"
                              onClick={() => setExpanded(purchase.id)}
                              className="grid w-full cursor-pointer grid-cols-[3rem_1fr_auto] items-center gap-4 rounded-xl py-2 text-left hover:bg-bg-light/60 focus-visible:outline-2 focus-visible:outline-plum">
                              <span className="flex flex-col items-center leading-none">
                                <span className="font-Outfit text-3xl">{day}</span>
                                <span className="text-sm text-black/70">{month}</span>
                              </span>
                              <span className="min-w-0">
                                <span className="block truncate font-Outfit text-xl">
                                  {purchase.proveedor || "Sin proveedor"}
                                </span>
                                <span className="block truncate text-base text-black/70">
                                  {purchase.observaciones || `Compra #${purchase.id}`}
                                </span>
                              </span>
                              <span className={`text-right text-xl tabular-nums ${purchase.anulada ? "text-black/50 line-through" : ""}`}>
                                {purchaseMoney(purchase.total)}
                                {purchase.anulada && (
                                  <span className="block text-xs text-cancel no-underline">Anulada</span>
                                )}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            ))
          )}
        </div>

        {selected && (
          <>
            <div
              aria-hidden="true"
              onClick={() => setExpanded(null)}
              className="fixed inset-0 z-40 animate-fade-in bg-black/30"
            />
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="purchase-sheet-title"
              className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[85svh] animate-sheet-up max-w-2xl flex-col gap-4 overflow-y-auto rounded-t-3xl bg-bg-light px-4 pb-6 pt-4 shadow-xl sm:px-6">
              <div aria-hidden="true" className="mx-auto h-1 w-20 shrink-0 rounded-full bg-plum" />
              <header className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 id="purchase-sheet-title" className="font-Outfit text-3xl">
                    {selected.proveedor || "Sin proveedor"}
                  </h2>
                  <p className="text-base text-black/70">
                    {purchaseDate(selected.fecha)}
                    {selected.observaciones ? ` · ${selected.observaciones}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar"
                  onClick={() => setExpanded(null)}
                  className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full text-2xl hover:bg-mauve/40">
                  ×
                </button>
              </header>

              <div className="flex flex-col gap-4 rounded-2xl border border-black/20 p-4">
                {selected.items.map((item, index) => (
                  <div key={index} className="flex flex-col gap-1 border-b border-black/15 pb-4 last:border-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-lg">
                        {[item.plantaFamilia, item.descripcion].filter(Boolean).join(" ")}
                      </span>
                      <span className="shrink-0 rounded-full bg-secondary-dark/40 px-3 py-1 text-sm text-secondary">
                        {purchaseTypes.find((type) => type.value === item.tipo)?.label ?? item.tipo}
                      </span>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 text-sm text-black/70 tabular-nums">
                      <span>Cantidad {item.cantidad} × {purchaseMoney(item.precioUnitario)}</span>
                      <span>Subtotal {purchaseMoney(itemSubtotal(item))}</span>
                    </div>
                  </div>
                ))}
                {selected.items.length === 0 && (
                  <p className="text-sm text-black/60">Esta compra no tiene ítems detallados.</p>
                )}
                <div className="flex justify-between border-t border-black/20 pt-4 text-xl tabular-nums">
                  <span>Total</span>
                  <span>{purchaseMoney(selected.total)}</span>
                </div>
              </div>

              <p className="text-sm text-black/70">
                {selected.stockAplicado
                  ? selected.anulada
                    ? "Movimiento de stock revertido al anular la compra."
                    : "Las plantas de esta compra ingresaron al stock automáticamente."
                  : "Compra anterior al stock automático. Su edición o anulación no modifica el inventario."}
              </p>

              {!selected.anulada && (
                <div className="grid grid-cols-2 gap-4">
                  <Link
                    to={`/admin/Compras/${selected.id}/editar`}
                    className="flex h-12 items-center justify-center gap-2 rounded-xl border border-plum text-base text-plum">
                    <Pen aria-hidden="true" className="h-4 w-4" />
                    Editar compra
                  </Link>
                  <button
                    type="button"
                    onClick={() => askCancel(selected)}
                    className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-cancel text-base text-white">
                    <Trash aria-hidden="true" className="h-4 w-4" />
                    Anular compra
                  </button>
                </div>
              )}
            </section>
          </>
        )}
        {cancelDialog}
      </main>
    );
  }

  return (
    <main className="h-svh overflow-y-auto overscroll-y-contain bg-bg-dark px-6 py-5 font-Manrope text-black">
      <div className="w-full max-w-11/12">
        <header className="mb-5">
          <h1 className="font-Outfit text-3xl font-medium">Compras</h1>
        </header>
        <section
          aria-label="Resumen del período"
          className="mb-8 grid max-w-4xl gap-5 sm:grid-cols-2">
          <article className="rounded-md bg-bg-light px-4 py-3 shadow-[0px_4px_4px_0px_rgba(0,0,0,0.2)]">
            <h2 className="font-Outfit text-xl font-light">Total comprado</h2>
            <p className="my-4 break-words text-4xl font-medium tabular-nums">
              {ready ? purchaseMoney(total) : "—"}
            </p>
            <p className="text-sm text-black/70">{periodLabel}</p>
          </article>
          <article className="rounded-md bg-bg-light px-4 py-3 shadow-[0px_4px_4px_0px_rgba(0,0,0,0.2)]">
            <h2 className="font-Outfit text-xl font-light">
              Compras registradas
            </h2>
            <p className="my-4 text-4xl font-medium tabular-nums">
              {ready ? active.length : "—"}
            </p>
            <p className="text-sm text-black/70">
              Compras vigentes del período
            </p>
          </article>
        </section>
        <section aria-label="Listado de compras" className="w-full">
          <div className="mb-5 flex flex-wrap items-center gap-4">
            <label className="relative flex min-w-0 flex-1 items-center sm:max-w-sm">
              <Search aria-hidden="true" className="absolute left-3 h-5 w-5" />
              <input
                aria-label="Buscar compras"
                type="search"
                placeholder="Buscar proveedor, resumen o ítem"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className={`${inputClass} w-full py-3 pl-11 rounded-md`}
              />
            </label>
            <Link
              to="/admin/Compras/nueva"
              className="flex items-center gap-2 rounded-xl bg-alt-dark px-4 py-2.5 font-Outfit font-light text-lg text-white shadow-sm">
              <MiniAdd className="h-5 w-5" />
              Nueva compra
            </Link>
            <label className="flex items-center gap-2 sm:ml-auto">
              <Calendar aria-hidden="true" className="h-5 w-5" />
              <select
                aria-label="Período de compras"
                value={period}
                onChange={(event) => setPeriod(event.target.value as Period)}
                className={`${inputClass} cursor-pointer`}>
                <option value="month">Este mes</option>
                <option value="previous">Mes pasado</option>
                <option value="all">Todo el historial</option>
                <option value="custom">Personalizado</option>
              </select>
            </label>
          </div>
          {period === "custom" && (
            <div className="mb-4 flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-sm">
                Desde
                <input
                  type="date"
                  min="1000-01-01"
                  max="9999-12-31"
                  value={customFrom}
                  onChange={(event) => setCustomFrom(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Hasta
                <input
                  type="date"
                  min="1000-01-01"
                  max="9999-12-31"
                  value={customTo}
                  onChange={(event) => setCustomTo(event.target.value)}
                  className={inputClass}
                />
              </label>
              {!validRange && (
                <p role="alert" className="text-sm text-cancel">
                  Elegí un rango válido: desde debe ser anterior o igual a
                  hasta.
                </p>
              )}
            </div>
          )}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <p className="text-black/60">
              Las tarjetas resumen el período completo y excluyen las compras
              anuladas.
            </p>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeCancelled}
                onChange={(event) => setIncludeCancelled(event.target.checked)}
                className="accent-alt-dark"
              />
              Mostrar anuladas
            </label>
          </div>
          {message && (
            <p role="status" className="mb-4 text-sm text-primary-dark">
              {message}
            </p>
          )}
          {loading && validRange ? (
            <AdminListSkeleton label="Cargando compras..." rows={6} card={false} className="py-4" />
          ) : error ? (
            <div role="alert" className="py-6">
              <p className="text-cancel">{error}</p>
              <button
                type="button"
                onClick={() => setAttempt((value) => value + 1)}
                className="mt-3 text-alt-dark underline cursor-pointer">
                Reintentar
              </button>
            </div>
          ) : (
            validRange && (
              <>
                <div
                  className="hidden grid-cols-[9rem_1.4fr_2fr_10rem_1.5rem] gap-4 border-b border-black/20 px-4 py-3 font-Outfit text-lg lg:grid"
                  aria-hidden="true">
                  <span>Fecha</span>
                  <span>Proveedor</span>
                  <span>Resumen</span>
                  <span className="text-right">Monto</span>
                  <span />
                </div>
                {visible.length === 0 ? (
                  <div className="rounded-sm bg-bg-light/60 px-5 py-10 text-center">
                    <h2 className="font-Outfit text-xl">
                      {search.trim()
                        ? "No hay compras que coincidan"
                        : "No hay compras en este período"}
                    </h2>
                    <p className="mt-2 text-sm text-black/60">
                      {search.trim()
                        ? "Probá con otro proveedor, resumen o producto."
                        : "Registrá una nueva compra o elegí otro período."}
                    </p>
                  </div>
                ) : (
                  visible.map((purchase) => (
                    <article
                      key={purchase.id}
                      className={`border-b border-black/25 ${expanded === purchase.id ? "bg-bg-light/80 shadow-sm" : ""}`}>
                      <h2>
                        <button
                          type="button"
                          aria-expanded={expanded === purchase.id}
                          aria-controls={`purchase-${purchase.id}`}
                          onClick={() =>
                            setExpanded((current) =>
                              current === purchase.id ? null : purchase.id,
                            )
                          }
                          className="grid w-full grid-cols-[1fr_auto] items-center gap-3 px-4 py-5 text-left cursor-pointer hover:bg-bg-light/50 focus-visible:outline-2 focus-visible:outline-alt lg:grid-cols-[9rem_1.4fr_2fr_10rem_1.5rem] lg:gap-4">
                          <span className="text-sm text-black/70 lg:text-base">
                            {purchaseDate(purchase.fecha)}
                          </span>
                          <span className="col-start-1 break-words font-medium lg:col-auto lg:font-normal">
                            {purchase.proveedor || "Sin proveedor"}
                          </span>
                          <span className="col-start-1 min-w-0 break-words text-sm lg:col-auto lg:text-base">
                            {purchase.observaciones || `Compra #${purchase.id}`}
                            {purchase.anulada && (
                              <span className="ml-2 inline-block rounded-sm bg-cancel/10 px-2 py-0.5 text-xs text-cancel">
                                Anulada
                              </span>
                            )}
                          </span>
                          <span
                            className={`col-start-2 row-start-2 whitespace-nowrap text-right tabular-nums lg:col-auto lg:row-auto ${purchase.anulada ? "text-black/50 line-through" : ""}`}>
                            {purchaseMoney(purchase.total)}
                          </span>
                          <Arrow2
                            aria-hidden="true"
                            className={`col-start-2 row-start-1 justify-self-end transition-transform lg:col-auto lg:row-auto ${expanded === purchase.id ? "rotate-90" : ""}`}
                          />
                        </button>
                      </h2>
                      {expanded === purchase.id && (
                        <div
                          id={`purchase-${purchase.id}`}
                          className="animate-expand px-4 pb-4">
                          <div className="overflow-x-auto">
                            <table className="w-full min-w-160 text-left text-sm">
                              <caption className="sr-only">
                                Detalle de la compra #{purchase.id}
                              </caption>
                              <thead className="border border-black/40 bg-bg-light font-Outfit text-base">
                                <tr>
                                  <th
                                    scope="col"
                                    className="px-3 py-2 font-normal">
                                    Producto / insumo
                                  </th>
                                  <th
                                    scope="col"
                                    className="px-3 py-2 font-normal">
                                    Tipo
                                  </th>
                                  <th
                                    scope="col"
                                    className="px-3 py-2 text-right font-normal">
                                    Cantidad
                                  </th>
                                  <th
                                    scope="col"
                                    className="px-3 py-2 text-right font-normal">
                                    Precio unitario
                                  </th>
                                  <th
                                    scope="col"
                                    className="px-3 py-2 text-right font-normal">
                                    Subtotal
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {purchase.items.map((item, index) => (
                                  <tr
                                    key={index}
                                    className="border-b border-black/5">
                                    <td className="px-3 py-4 flex gap-1">
                                      <div>{item.plantaFamilia}</div>
                                      <div>{item.descripcion}</div>
                                    </td>
                                    <td className="px-3 py-4">
                                      {purchaseTypes.find(
                                        (type) => type.value === item.tipo,
                                      )?.label ?? item.tipo}
                                    </td>
                                    <td className="px-3 py-4 text-right tabular-nums">
                                      {item.cantidad}
                                    </td>
                                    <td className="px-3 py-4 text-right whitespace-nowrap tabular-nums">
                                      {purchaseMoney(item.precioUnitario)}
                                    </td>
                                    <td className="px-3 py-4 text-right whitespace-nowrap tabular-nums">
                                      {purchaseMoney(itemSubtotal(item))}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          {purchase.items.length === 0 && (
                            <p className="py-4 text-sm text-black/60">
                              Esta compra no tiene ítems detallados.
                            </p>
                          )}
                          <p className="mt-3 text-xs text-black/60">
                            {purchase.stockAplicado
                              ? purchase.anulada
                                ? "Movimiento de stock revertido al anular la compra."
                                : "Las plantas de esta compra ingresaron al stock automáticamente."
                              : "Compra anterior al stock automático. Su edición o anulación no modifica el inventario."}
                          </p>
                          {!purchase.anulada && (
                            <div className="mt-4 flex flex-wrap gap-3">
                              <Link
                                to={`/admin/Compras/${purchase.id}/editar`}
                                className="flex items-center gap-2 rounded-md border border-alt-dark bg-bg-light px-3 py-1.5 text-sm shadow-sm">
                                <Pen className="h-4 w-4" />
                                Editar compra
                              </Link>
                              <button
                                type="button"
                                onClick={() => askCancel(purchase)}
                                className="flex items-center gap-2 rounded-md bg-cancel px-3 py-1.5 text-sm text-white shadow-sm cursor-pointer">
                                <Trash className="h-4 w-4 color-white" />
                                Anular compra
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  ))
                )}
              </>
            )
          )}
        </section>
      </div>
      {cancelDialog}
    </main>
  );
}
