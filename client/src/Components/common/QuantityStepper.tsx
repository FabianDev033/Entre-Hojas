interface QuantityStepperProps {
  quantity: number;
  max: number;
  onChange: (quantity: number) => void;
  /** Si está, tocar el número abre la elección de cantidad con precios. */
  onOpen?: () => void;
}

const stepClass =
  "flex size-12 shrink-0 cursor-pointer items-center justify-center text-2xl leading-none text-primary-darkest transition-colors hover:bg-bg-darker/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-darkest disabled:cursor-default disabled:bg-transparent disabled:opacity-30";
const valueClass = "flex h-12 w-14 items-center justify-center gap-1 font-Outfit text-lg text-black";

/** Selector de cantidad − / + de las fichas de planta y de combo. */
export default function QuantityStepper({ quantity, max, onChange, onOpen }: QuantityStepperProps) {
  return (
    <div
      role="group"
      aria-label="Cantidad"
      className="flex h-12 w-fit items-center overflow-hidden rounded-full bg-bg-darker/40 font-Manrope lg:bg-bg-light">
      <button
        type="button"
        aria-label="Uno menos"
        disabled={quantity <= 1}
        onClick={() => onChange(quantity - 1)}
        className={stepClass}>
        −
      </button>
      {onOpen ? (
        <button
          type="button"
          aria-label={`Cantidad: ${quantity}. Ver precios por cantidad`}
          aria-haspopup="dialog"
          onClick={onOpen}
          className={`${valueClass} cursor-pointer transition-colors hover:bg-bg-darker/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-darkest`}>
          {quantity}
          <svg viewBox="0 0 12 12" aria-hidden="true" className="size-3 fill-none stroke-current stroke-[1.5]">
            <path d="m2.5 4.5 3.5 3.5 3.5-3.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : (
        <span className={valueClass}>{quantity}</span>
      )}
      <button
        type="button"
        aria-label="Uno más"
        disabled={quantity >= max}
        onClick={() => onChange(quantity + 1)}
        className={stepClass}>
        +
      </button>
      <span className="sr-only" aria-live="polite">
        Cantidad: {quantity}
      </span>
    </div>
  );
}
