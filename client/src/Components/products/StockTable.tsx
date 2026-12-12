import type { Product } from "../../contexts/ProductsContext";
import { PlantThumb, StockMeter } from "./StockMeter";
import { groupByLevel, levelText, maxAddition, type StockDraft } from "./stock";

const columns = "grid-cols-[4rem_minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1.6fr)_minmax(0,1.4fr)_6rem]";

/** Casillero "Sumar": se escribe el número o se usan los atajos +1 / +5. */
export function AdditionInput({ product, draft }: { product: Product; draft: StockDraft }) {
  const value = draft.draft[product.id] ?? 0;
  return (
    <div className="flex items-center gap-2">
      <label
        className={`flex h-10 w-24 items-center rounded-lg bg-bg px-3 font-Outfit text-lg transition focus-within:ring-2 focus-within:ring-plum/30 ${value > 0 ? "border-2 border-plum text-black" : "border border-black/15 text-black/40"}`}>
        <span aria-hidden="true">+</span>
        <input
          type="text"
          inputMode="numeric"
          aria-label={`Unidades a sumar a ${product.nombre}`}
          value={value > 0 ? String(value) : ""}
          placeholder="0"
          maxLength={String(maxAddition).length}
          disabled={draft.isSaving}
          onChange={(event) => draft.set(product.id, Number(event.target.value.replace(/\D/g, "")))}
          onKeyDown={(event) => {
            if (event.key === "Enter") void draft.save();
          }}
          className="w-full min-w-0 bg-transparent text-black placeholder:text-black/40 focus:outline-none"
        />
      </label>
      {[1, 5].map((amount) => (
        <button
          key={amount}
          type="button"
          disabled={draft.isSaving}
          onClick={() => draft.add(product.id, amount)}
          aria-label={`Sumar ${amount} a ${product.nombre}`}
          className="h-8 cursor-pointer rounded-full border border-black/15 px-2 font-Manrope text-sm font-medium text-plum transition hover:bg-mauve/40 disabled:opacity-40">
          +{amount}
        </button>
      ))}
    </div>
  );
}

/** Pantalla de stock en la compu: tabla agrupada por urgencia, se guarda todo junto. */
export default function StockTable({ products, draft }: { products: Product[]; draft: StockDraft }) {
  const groups = groupByLevel(products);

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-2xl bg-bg-light shadow-md">
      <div className={`grid ${columns} items-center bg-bg px-4 py-3 font-Outfit text-sm text-black/60`}>
        <span>ID</span>
        <span>Planta</span>
        <span>Familia</span>
        <span>Stock</span>
        <span>Sumar</span>
        <span className="text-right">Queda en</span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pb-8">
        {groups.map((group) => (
          <section key={group.level} aria-label={group.label}>
            <h2 className="flex items-center gap-2 px-4 pb-2 pt-4 font-Outfit text-base font-normal">
              <span className={levelText[group.level]}>{group.label}</span>
              <span className="text-sm text-black/50">{group.products.length}</span>
            </h2>
            {group.products.map((product) => {
              const adding = draft.draft[product.id] ?? 0;
              return (
                <div
                  key={product.id}
                  className={`grid ${columns} min-h-16 items-center border-b border-black/10 px-4 font-Manrope text-black transition-colors ${adding > 0 ? "bg-plum/8" : ""}`}>
                  <span className="text-black/60">{product.id}</span>
                  <span className="flex min-w-0 items-center gap-3 pr-4">
                    <PlantThumb product={product} className="size-10" />
                    <span className="min-w-0">
                      <span className="block truncate font-Outfit text-lg">{product.nombre}</span>
                      {(!product.visible || !product.habilitado) && (
                        <span className="block text-xs text-cancel">
                          {!product.habilitado ? "Deshabilitado" : "Oculto en la tienda"}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="truncate pr-4 text-black/60">{product.categoria ?? "—"}</span>
                  <div className="flex flex-col gap-2 pr-8">
                    <span className="flex items-baseline gap-2">
                      <span className={`font-medium ${product.stockBajo || product.stock === 0 ? "text-cancel" : ""}`}>
                        {product.stock}
                      </span>
                      {product.stockMinimo > 0 && (
                        <span className="text-xs text-black/50">avisa con {product.stockMinimo}</span>
                      )}
                    </span>
                    <StockMeter product={product} adding={adding} />
                  </div>
                  <AdditionInput product={product} draft={draft} />
                  <span className="text-right font-Outfit text-lg">
                    {adding > 0 ? product.stock + adding : <span className="text-black/40">—</span>}
                  </span>
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}
