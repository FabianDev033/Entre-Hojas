import { Link } from "react-router-dom";
import { NoStock } from "../../assets/icons";
import { ComboCollage } from "../common";
import { comboContents, comboSavings, type ComboCard } from "../../utils/combos";
import { storeMoney } from "../../utils/quantityOffer";

/**
 * Fila de combos del inicio: en el celu se desliza de costado; en desktop es
 * una grilla. No se muestra si Pedro no tiene combos a la venta.
 */
export default function ComboRow({ combos }: { combos: readonly ComboCard[] | undefined }) {
  if (!combos?.length) return null;
  // Los que se pueden comprar van primero; los sin stock quedan al final.
  const sorted = [...combos].sort((a, b) => Number(b.disponibles > 0) - Number(a.disponibles > 0));

  return (
    <section aria-labelledby="combos-heading" className="mx-auto w-full max-w-6xl pt-4 lg:px-8 lg:pt-6">
      <div className="flex items-baseline justify-between gap-4 px-4 sm:px-6 lg:px-0">
        <h2 id="combos-heading" className="font-Outfit text-xl font-medium text-primary-darkest lg:text-2xl">
          Combos
        </h2>
        <span className="font-Manrope text-xs text-black/60 lg:text-sm">Plantas que van juntas, a mejor precio</span>
      </div>
      <ul className="scrollbar-none mt-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:scroll-px-6 sm:px-6 lg:grid lg:grid-cols-4 lg:gap-6 lg:overflow-visible lg:px-0">
        {sorted.map((combo) => (
          <li key={combo.id} className="w-60 shrink-0 snap-start sm:w-64 lg:w-auto">
            <ComboTile combo={combo} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function ComboTile({ combo }: { combo: ComboCard }) {
  const soldOut = combo.disponibles === 0;
  const savings = comboSavings(combo);

  return (
    <Link
      to={`/combo/${combo.id}`}
      className="relative flex h-full flex-col overflow-hidden rounded-2xl bg-[linear-gradient(to_top,#F2EBE3_0%,#F2EBE3_28%,#D8CAB8_100%)] shadow-sm transition duration-300 ease-in-out hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest">
      {soldOut && (
        <>
          <NoStock className="absolute right-0 top-0 z-10 h-20 w-20 drop-shadow-md" aria-hidden="true" />
          <span className="absolute -right-2 top-5.5 z-10 flex w-20 rotate-45 items-center justify-center font-outfit text-xs text-white">
            SIN STOCK
          </span>
        </>
      )}
      <div className={`aspect-[1.2] w-full p-2 ${soldOut ? "opacity-60 grayscale-50" : ""}`}>
        <ComboCollage name={combo.nombre} cover={combo.portada} plants={combo.plantas} className="rounded-xl" />
      </div>
      <span className="absolute left-3 top-3 rounded-full bg-alt-dark px-2.5 py-0.5 font-Outfit text-xs text-white shadow">
        Combo
      </span>
      <div className="flex flex-1 flex-col gap-1 px-3 pb-3">
        <span className="font-Outfit text-base leading-tight text-primary-darkest sm:text-lg">{combo.nombre}</span>
        <span className="line-clamp-2 font-Manrope text-xs text-black/60">{comboContents(combo.plantas)}</span>
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-1">
          <span className="font-Manrope text-xl text-primary-darkest">{storeMoney.format(combo.precio)}</span>
          {savings > 0 && (
            <span className="font-Manrope text-sm text-black/50 line-through">
              {storeMoney.format(combo.precioSuelto)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
