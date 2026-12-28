import type { ReactNode } from "react";

/** Recuadro "esqueleto" con brillo animado. Se le da tamaño y forma con className. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton ${className}`} />;
}

/**
 * Envuelve los esqueletos de una pantalla: anuncia "Cargando..." a los lectores
 * de pantalla una sola vez y oculta los recuadros, que son solo decoración.
 */
export function SkeletonStatus({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

const range = (count: number) => Array.from({ length: count }, (_, index) => index);

/** Grilla de tarjetas de plantas mientras carga el catálogo (mismas medidas que ProductList). */
export function ProductGridSkeleton({
  count = 8,
  compact = false,
}: {
  count?: number;
  compact?: boolean;
}) {
  return (
    <SkeletonStatus
      label="Cargando plantas..."
      className="mx-auto mt-5 grid w-full max-w-6xl grid-cols-2 gap-3 px-4 pb-28 sm:grid-cols-3 sm:gap-4 sm:px-6 sm:pb-20 lg:grid-cols-4 lg:gap-6 lg:px-8 lg:pb-16">
      {range(count).map((index) => (
        <div
          key={index}
          aria-hidden="true"
          className="flex min-w-0 flex-col overflow-hidden rounded-2xl bg-[linear-gradient(to_top,#F2EBE3_0%,#F2EBE3_28%,#D8CAB8_100%)] shadow-sm">
          <div
            className={`flex w-full items-center justify-center ${compact ? "aspect-[1.2] p-2" : "aspect-[1.05] p-4"} sm:aspect-[1.1] lg:aspect-[1.2] lg:p-4 xl:aspect-[1.1] xl:p-6`}>
            <Skeleton className="h-full w-3/5 rounded-2xl" />
          </div>
          <div className="flex flex-col gap-2 px-3 pb-4 sm:px-4 xl:gap-3 xl:px-5 xl:pb-5">
            <Skeleton className="h-4 w-4/5 rounded-full" />
            <Skeleton className="h-6 w-1/2 rounded-full" />
          </div>
        </div>
      ))}
    </SkeletonStatus>
  );
}

/** Ficha de planta: foto grande, título, precio y botones. */
export function PlantDetailSkeleton() {
  return (
    <SkeletonStatus
      label="Cargando planta..."
      className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:px-6 md:grid md:grid-cols-2 md:items-start lg:gap-12 lg:px-8">
      <Skeleton className="relative left-1/2 aspect-square max-h-[70svh] w-screen -translate-x-1/2 sm:aspect-auto sm:h-96 sm:max-h-none md:left-auto md:aspect-square md:h-auto md:w-full md:translate-x-0 md:rounded-xl" />
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-3">
          <Skeleton className="h-3 w-32 rounded-full" />
          <Skeleton className="h-8 w-3/4 rounded-full" />
          <Skeleton className="h-8 w-1/3 rounded-full" />
        </div>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-full rounded-full" />
          <Skeleton className="h-4 w-full rounded-full" />
          <Skeleton className="h-4 w-2/3 rounded-full" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Skeleton className="h-12 rounded-full" />
          <Skeleton className="h-12 rounded-full" />
        </div>
      </div>
    </SkeletonStatus>
  );
}

/** Seguimiento de una orden: tarjeta blanca con el resumen. */
export function OrderSkeleton() {
  return (
    <SkeletonStatus
      label="Cargando orden..."
      className="flex w-full max-w-2xl flex-col items-center gap-4 rounded-3xl bg-[#fff] px-5 py-8 shadow-md sm:px-7">
      <Skeleton className="size-14 rounded-full" />
      <Skeleton className="h-8 w-56 rounded-full" />
      <Skeleton className="h-4 w-40 rounded-full" />
      <div className="mt-4 flex w-full flex-col gap-3">
        {range(3).map((index) => (
          <div key={index} className="flex items-center gap-4">
            <Skeleton className="size-12 shrink-0 rounded-xl" />
            <Skeleton className="h-4 flex-1 rounded-full" />
            <Skeleton className="h-4 w-16 rounded-full" />
          </div>
        ))}
      </div>
      <Skeleton className="mt-4 h-12 w-full rounded-xl" />
    </SkeletonStatus>
  );
}

/**
 * Lista del panel (órdenes, productos, compras, ofertas...): filas con un
 * recuadro a la izquierda opcional y dos líneas de texto.
 */
export function AdminListSkeleton({
  label,
  rows = 5,
  card = true,
  thumb = false,
  className = "",
}: {
  label: string;
  rows?: number;
  /** true = cada fila es una tarjeta clara; false = filas separadas por una línea. */
  card?: boolean;
  thumb?: boolean;
  className?: string;
}) {
  return (
    <SkeletonStatus label={label} className={`flex w-full flex-col ${card ? "gap-4" : ""} ${className}`}>
      {range(rows).map((index) => (
        <div
          key={index}
          className={`flex items-center gap-4 ${card ? "min-h-16 rounded-xl bg-bg-light p-4 shadow-sm" : "border-b border-black/15 py-4"}`}>
          {thumb && <Skeleton className="size-12 shrink-0 rounded-xl" />}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className={`h-4 rounded-full ${index % 2 ? "w-1/2" : "w-2/3"}`} />
            <Skeleton className="h-3 w-1/3 rounded-full" />
          </div>
          <Skeleton className="h-4 w-16 shrink-0 rounded-full" />
        </div>
      ))}
    </SkeletonStatus>
  );
}

/** Formulario del panel (editar producto o compra): título y campos. */
export function FormSkeleton({ label, fields = 5 }: { label: string; fields?: number }) {
  return (
    <SkeletonStatus label={label} className="flex w-full flex-col gap-6">
      <Skeleton className="h-8 w-56 rounded-full" />
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-6">
        {range(fields).map((index) => (
          <div key={index} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-24 rounded-full" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        ))}
      </div>
    </SkeletonStatus>
  );
}
