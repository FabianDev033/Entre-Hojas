import { useNavigate } from "react-router-dom";
import { LeafCategory } from "../../assets/icons";
import { Skeleton } from "../../Components/common";
import { usePlantFamilies } from "../../hooks/usePlantFamilies";
import { familyImage } from "../../utils/familyIcon";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark";

export default function Category() {
  const navigate = useNavigate();
  const { families, offerCount, total, error: countsError } = usePlantFamilies();

  const handleNavigate = (name: string) => navigate(`/categories/${name}`);
  const formatCount = (amount: number | undefined) => {
    if (amount === undefined) return "…";
    return `${amount} ${amount === 1 ? "variedad" : "variedades"}`;
  };

  // "Ver todo" y "Ofertas" van como botones chicos arriba: las tarjetas grandes son solo familias.
  const shortcuts = [
    {
      key: "Todo",
      label: "Ver todo",
      amount: total,
      className: "border-black/15 bg-bg-light text-black hover:bg-bg",
    },
    {
      key: "Ofertas",
      label: "Ofertas",
      amount: offerCount,
      className: "border-alt/40 bg-alt/10 text-alt-dark hover:bg-alt/20",
    },
  ];

  return (
    <main className="min-h-[calc(100svh-64px)] w-full font-Outfit text-black">
      <section className="mx-auto w-full max-w-6xl px-4 pt-4 pb-28 sm:px-6 sm:pt-5 lg:pb-16">
        <h1 className="mb-3 text-3xl font-semibold leading-tight sm:mb-4 sm:text-4xl">
          Categorías
        </h1>

        <div className="mb-6 flex flex-wrap gap-3">
          {shortcuts.map(({ key, label, amount, className }) => (
            <button
              type="button"
              key={key}
              onClick={() => handleNavigate(key)}
              aria-label={`${label}, ${formatCount(amount)}`}
              className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 transition-colors ${className} ${focusRing}`}>
              <span className="text-base font-semibold">{label}</span>
              <span className="font-Manrope text-sm opacity-70">{amount ?? "…"}</span>
            </button>
          ))}
        </div>

        {countsError && (
          <p className="mb-3 font-Manrope text-sm text-black/70" role="status">
            No pudimos actualizar las cantidades.
          </p>
        )}

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-6">
          {families === null &&
            Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-52 rounded-2xl lg:h-64" />
            ))}

          {families?.map(({ name, count: amount, image: uploaded }) => {
            const image = familyImage(name, uploaded);
            return (
              <button
                type="button"
                key={name}
                onClick={() => handleNavigate(name)}
                aria-label={`${name}, ${formatCount(amount)}`}
                // w-full en los hijos: Safari viejo no estira los hijos de un <button> flex.
                className={`group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-black/10 bg-bg-light text-left transition-shadow hover:shadow-md ${focusRing}`}>
                <span className="flex h-36 w-full items-center justify-center bg-bg-dark p-3 lg:h-44">
                  {image ? (
                    <img
                      src={image}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none"
                    />
                  ) : (
                    <LeafCategory aria-hidden="true" className="h-12 w-12 text-primary-dark/70" />
                  )}
                </span>
                <span className="flex w-full flex-col gap-1 px-3 py-3 lg:px-4">
                  <span className="text-lg font-semibold leading-tight">{name}</span>
                  <span className="font-Manrope text-xs text-black/60 sm:text-sm">
                    {formatCount(amount)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
}
