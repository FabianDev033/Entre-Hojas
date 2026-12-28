import { useState } from "react";
import { priceWithOffer, storeMoney, type StoreOffer } from "../../utils/quantityOffer";
import { bulkOrderMessage, maxPerOrder, MAX_UNITS_PER_PLANT } from "../../utils/orderLimits";
import { WhatsappButton } from "../common";
import DetailSheet from "./DetailSheet";

interface QuantityModalProps {
  name: string;
  onClose: () => void;
  setSelectedQuantity: (quantity: number) => void;
  selectedQuantity: number;
  /** Precio unitario ya con el % de descuento de la planta. */
  unit: number;
  stock: number;
  offer?: StoreOffer | null;
}

const unitsLabel = (quantity: number) => (quantity === 1 ? "unidad" : "unidades");

/** Grilla de 1 a 6 con el precio de cada cantidad (oferta incluida); tocar elige y cierra. */
export default function QuantityModal({ name, onClose, setSelectedQuantity, selectedQuantity, unit, stock, offer }: QuantityModalProps) {
  const [custom, setCustom] = useState("");
  const customValue = Number(custom);
  const max = maxPerOrder(stock);
  const customValid = Number.isInteger(customValue) && customValue >= 1 && customValue <= max;
  const isOverMax = customValue > max;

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
          // El aviso de abajo explica el máximo mejor que el globo del navegador.
          noValidate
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
            max={max}
            aria-invalid={isOverMax}
            aria-describedby={isOverMax ? "custom-quantity-error" : undefined}
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
            placeholder="Ej: 8"
            className="h-10 w-20 rounded-lg border border-black/15 bg-bg-light px-3 text-center font-Manrope text-black outline-none focus:border-primary-dark"
          />
          <button
            type="submit"
            disabled={!customValid}
            className="h-10 cursor-pointer rounded-full bg-primary-dark px-5 font-Manrope text-sm text-bg-light disabled:cursor-not-allowed disabled:opacity-40">
            Usar
          </button>
        </form>
      )}
      {isOverMax && (
        <div className="mt-3 flex flex-col gap-3 font-Manrope text-sm">
          <p id="custom-quantity-error" role="alert" className="text-cancel">
            {stock > MAX_UNITS_PER_PLANT
              ? `Online podés pedir hasta ${MAX_UNITS_PER_PLANT}. Para más, escribinos.`
              : `Hay ${stock} disponibles.`}
          </p>
          {stock > MAX_UNITS_PER_PLANT && (
            <WhatsappButton message={bulkOrderMessage([{ name, quantity: customValue }])} className="flex w-full" />
          )}
        </div>
      )}
    </DetailSheet>
  );
}
