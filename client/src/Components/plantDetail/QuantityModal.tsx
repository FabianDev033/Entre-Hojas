import { useState } from "react";
import { Add, Subtract } from "../../assets/icons";
import { priceWithOffer, storeMoney, type StoreOffer } from "../../utils/quantityOffer";
import DetailSheet from "./DetailSheet";

interface QuantityModalProps {
  onClose: () => void;
  setSelectedQuantity: (quantity: number) => void;
  selectedQuantity: number;
  /** Precio unitario ya con el % de descuento de la planta. */
  unit: number;
  stock: number;
  offer?: StoreOffer | null;
}

const unitsLabel = (quantity: number) => (quantity === 1 ? "unidad" : "unidades");

/** Idea A: grilla de 1 a 6 con el precio de cada cantidad; tocar elige y cierra. */
export function QuantityModalGrid({ onClose, setSelectedQuantity, selectedQuantity, unit, stock, offer }: QuantityModalProps) {
  const [custom, setCustom] = useState("");
  const customValue = Number(custom);
  const customValid = Number.isInteger(customValue) && customValue >= 1 && customValue <= stock;

  const choose = (quantity: number) => {
    setSelectedQuantity(quantity);
    onClose();
  };

  return (
    <DetailSheet title="Elegí la cantidad" subtitle={`Hay ${stock} disponibles`} onClose={onClose}>
      <div className="grid grid-cols-3 gap-2 pt-2">
        {[1, 2, 3, 4, 5, 6].map((quantity) => {
          const pricing = priceWithOffer(unit, quantity, offer);
          const selected = quantity === selectedQuantity;
          const isOffer = offer?.cantidad === quantity && pricing.packs > 0;
          return (
            <button
              key={quantity}
              type="button"
              disabled={quantity > stock}
              onClick={() => choose(quantity)}
              aria-pressed={selected}
              className={`relative flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-2 pt-4 pb-3 font-Manrope transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                selected
                  ? "border-primary-dark bg-primary/20"
                  : "border-black/10 bg-white/60 hover:border-black/25"
              }`}>
              {isOffer && (
                <span className="absolute -top-2 rounded-full bg-alt-dark px-2 text-xs font-semibold leading-5 text-bg-light">
                  Oferta
                </span>
              )}
              <span className="font-Outfit text-2xl leading-none text-black">{quantity}</span>
              <span className="text-xs font-light text-black/60">{unitsLabel(quantity)}</span>
              <span className={`text-sm ${isOffer ? "font-semibold text-alt-dark" : "text-black/80"}`}>
                {storeMoney.format(pricing.total)}
              </span>
            </button>
          );
        })}
      </div>
      {stock > 6 && (
        <form
          className="mt-4 flex items-center gap-2 rounded-xl border border-black/10 bg-white/60 p-2 pl-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (customValid) choose(customValue);
          }}>
          <label htmlFor="custom-quantity" className="flex-1 font-Manrope text-sm text-black/70">
            Otra cantidad
          </label>
          <input
            id="custom-quantity"
            type="number"
            inputMode="numeric"
            min={1}
            max={stock}
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
            placeholder="Ej: 12"
            className="h-10 w-20 rounded-lg border border-black/15 bg-bg-light px-3 text-center font-Manrope text-black outline-none focus:border-primary-dark"
          />
          <button
            type="submit"
            disabled={!customValid}
            className="h-10 cursor-pointer rounded-lg bg-primary-dark px-4 font-Manrope text-sm text-bg-light disabled:cursor-not-allowed disabled:opacity-40">
            Usar
          </button>
        </form>
      )}
    </DetailSheet>
  );
}

/** Idea B: contador con − / + , atajos y el total en vivo; se confirma con "Listo". */
export function QuantityModalStepper({ onClose, setSelectedQuantity, selectedQuantity, unit, stock, offer }: QuantityModalProps) {
  const [quantity, setQuantity] = useState(Math.min(Math.max(1, selectedQuantity), stock));
  const pricing = priceWithOffer(unit, quantity, offer);
  const shortcuts = [...new Set([1, 2, offer?.cantidad ?? 3, 6, 10])]
    .filter((value) => value <= stock)
    .sort((a, b) => a - b);
  const clamp = (value: number) => Math.min(Math.max(1, value), stock);

  return (
    <DetailSheet
      title="Elegí la cantidad"
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={() => {
            setSelectedQuantity(quantity);
            onClose();
          }}
          className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary-dark font-Outfit text-lg text-bg-light shadow-md">
          Listo · {storeMoney.format(pricing.total)}
        </button>
      }>
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-center gap-6">
          <button
            type="button"
            aria-label="Una menos"
            disabled={quantity <= 1}
            onClick={() => setQuantity((value) => clamp(value - 1))}
            className="flex size-12 cursor-pointer items-center justify-center rounded-full border border-black/15 text-primary-dark disabled:cursor-not-allowed disabled:opacity-30">
            <Subtract className="w-4" />
          </button>
          <div className="flex w-24 flex-col items-center">
            <input
              type="number"
              inputMode="numeric"
              aria-label="Cantidad"
              min={1}
              max={stock}
              value={quantity}
              onChange={(event) => setQuantity(clamp(Number(event.target.value) || 1))}
              className="w-full bg-transparent text-center font-Outfit text-5xl text-black outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="font-Manrope text-xs text-black/50">de {stock} disponibles</span>
          </div>
          <button
            type="button"
            aria-label="Una más"
            disabled={quantity >= stock}
            onClick={() => setQuantity((value) => clamp(value + 1))}
            className="flex size-12 cursor-pointer items-center justify-center rounded-full bg-primary-dark text-bg-light disabled:cursor-not-allowed disabled:opacity-30">
            <Add className="w-4" />
          </button>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {shortcuts.map((value) => {
            const isOffer = offer?.cantidad === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setQuantity(value)}
                aria-pressed={quantity === value}
                className={`cursor-pointer rounded-full border px-4 py-1 font-Manrope text-sm transition-colors ${
                  quantity === value
                    ? "border-primary-dark bg-primary-dark text-bg-light"
                    : isOffer
                      ? "border-alt-dark/40 bg-alt-dark/10 text-alt-dark"
                      : "border-black/15 text-black/70"
                }`}>
                {value}
                {isOffer && " · oferta"}
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between rounded-xl bg-white/60 px-4 py-3 font-Manrope text-sm">
          <span className="text-black/70">
            {quantity} {unitsLabel(quantity)}
            {pricing.packs > 0 && <span className="text-alt-dark"> · con oferta</span>}
          </span>
          <span className="flex items-baseline gap-2">
            {pricing.packs > 0 && (
              <span className="text-xs text-black/40 line-through">{storeMoney.format(unit * quantity)}</span>
            )}
            <span className="font-semibold text-black">{storeMoney.format(pricing.total)}</span>
          </span>
        </div>
      </div>
    </DetailSheet>
  );
}

export default QuantityModalGrid;
