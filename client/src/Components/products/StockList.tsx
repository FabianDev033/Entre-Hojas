import { Add, Subtract } from "../../assets/icons";
import type { Product } from "../../contexts/ProductsContext";
import { StockMeter } from "./StockMeter";
import { draftSummary, groupByLevel, levelText, type StockDraft } from "./stock";

const stepButton =
  "flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition disabled:opacity-40";

/** Pantalla de stock en el celu: lista por urgencia con −/+ y una barra para guardar todo junto. */
export default function StockList({ products, draft }: { products: Product[]; draft: StockDraft }) {
  const groups = groupByLevel(products);

  return (
    <div className="flex flex-col pb-24">
      {groups.map((group) => (
        <section key={group.level} aria-label={group.label} className="flex flex-col">
          <h2 className="flex items-baseline gap-2 pt-4 font-Outfit text-base font-normal">
            <span className={levelText[group.level]}>{group.label}</span>
            <span className="text-sm text-black/50">{group.products.length}</span>
          </h2>
          <ul>
            {group.products.map((product) => {
              const adding = draft.draft[product.id] ?? 0;
              return (
                <li key={product.id} className="flex items-center gap-3 border-b border-black/15 py-4">
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-Outfit text-lg text-black">{product.nombre}</p>
                      <p className="truncate font-Manrope text-sm text-black/60">
                        {product.categoria ?? "Sin categoría"} · stock {product.stock}
                        {adding > 0 && (
                          <>
                            {" "}→ <span className="font-semibold text-black">{product.stock + adding}</span>
                          </>
                        )}
                      </p>
                    </div>
                    <StockMeter product={product} adding={adding} />
                  </div>
                  <div className="flex shrink-0 items-center gap-1 rounded-full border border-black/15 bg-bg p-1">
                    <button
                      type="button"
                      aria-label={`Restar uno a lo que se suma a ${product.nombre}`}
                      disabled={adding === 0 || draft.isSaving}
                      onClick={() => draft.add(product.id, -1)}
                      className={`${stepButton} text-plum`}>
                      <Subtract aria-hidden="true" className="h-2 w-4" />
                    </button>
                    <output
                      aria-live="polite"
                      className={`min-w-10 text-center font-Outfit text-lg ${adding > 0 ? "text-black" : "text-black/50"}`}>
                      {adding > 0 ? `+${adding}` : 0}
                    </output>
                    <button
                      type="button"
                      aria-label={`Sumar uno a ${product.nombre}`}
                      disabled={draft.isSaving}
                      onClick={() => draft.add(product.id, 1)}
                      className={`${stepButton} bg-plum text-bg-light`}>
                      <Add aria-hidden="true" className="size-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {draft.count > 0 && (
        <div className="fixed inset-x-3 bottom-24 z-20 mx-auto flex max-w-md animate-pop-in items-center gap-3 rounded-2xl bg-plum-dark py-3 pl-4 pr-3 text-white shadow-lg min-[400px]:inset-x-4">
          <span className="min-w-0 flex-1 truncate font-Outfit text-base">{draftSummary(draft)}</span>
          <button
            type="button"
            onClick={draft.discard}
            disabled={draft.isSaving}
            className="h-10 shrink-0 cursor-pointer rounded-lg px-3 font-Outfit text-base text-white/80 disabled:opacity-60">
            Descartar
          </button>
          <button
            type="button"
            onClick={() => void draft.save()}
            disabled={draft.isSaving}
            className="h-10 shrink-0 cursor-pointer rounded-lg bg-white px-4 font-Outfit text-base text-plum-dark disabled:opacity-60">
            {draft.isSaving ? "Guardando..." : "Guardar"}
          </button>
        </div>
      )}
    </div>
  );
}
