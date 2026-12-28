import { Truck, Wallet } from "../../assets/icons";

/** Entrega y pago a la vista, al lado de la compra. El detalle (tiempos, WhatsApp) sigue en el modal. */
export default function DeliveryInfo({ onOpen }: { onOpen: () => void }) {
  return (
    <section
      aria-label="Entrega y pago"
      className="flex flex-col gap-3 rounded-md bg-bg-dark px-4 py-3 font-Manrope text-base text-black">
      <p className="flex items-center gap-3">
        <Truck aria-hidden="true" className="size-6 shrink-0 text-primary-dark" />
        <span>
          <span className="font-semibold">Envío gratis</span> en Villa Mercedes y San&nbsp;Luis
        </span>
      </p>
      <p className="flex items-center gap-3">
        <span className="flex size-6 shrink-0 items-center justify-center text-primary-dark">
          <Wallet aria-hidden="true" className="size-5" />
        </span>
        <span className="font-semibold">Pagás al recibir</span>
      </p>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={onOpen}
        className="-my-2 ml-9 flex min-h-11 w-fit cursor-pointer items-center text-sm font-semibold text-primary-darkest underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-primary-darkest">
        Ver tiempos y formas de pago
      </button>
    </section>
  );
}
