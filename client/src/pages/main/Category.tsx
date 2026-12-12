import { useNavigate } from "react-router-dom";
import { LeafCategory } from "../../assets/icons";
import { usePlantFamilies } from "../../hooks/usePlantFamilies";
import { familyImage } from "../../utils/familyIcon";

export default function Category() {
  const navigate = useNavigate();
  const { families, offerCount, total, error: countsError } = usePlantFamilies();

  const handleNavigate = (name: string) => navigate(`/categories/${name}`);
  const formatCount = (amount: number | undefined) => {
    if (amount === undefined) return "…";
    return `${amount} ${amount === 1 ? "variedad" : "variedades"}`;
  };

  return (
    <main className="min-h-[calc(100svh-64px)] w-full font-Outfit text-black">
      <section className="mx-auto w-full max-w-6xl px-4 pt-4 pb-28 sm:px-6 sm:pt-5 lg:pb-16">
        <h1 className="mb-3 text-3xl font-semibold leading-tight sm:mb-4 sm:text-4xl">
          Categorías
        </h1>

        {countsError && (
          <p className="mb-3 font-Manrope text-sm text-black/70" role="status">
            No pudimos actualizar las cantidades.
          </p>
        )}

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-6">
          <button
            type="button"
            onClick={() => handleNavigate("Ofertas")}
            aria-label={`Ofertas, ${formatCount(offerCount)}`}
            className="col-span-2 flex min-h-24 lg:col-span-4 items-center justify-between gap-3 rounded-2xl bg-primary-dark px-4 py-3 text-left text-bg-light transition hover:bg-primary-dark/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest sm:min-h-28 sm:px-5">
            <span className="text-xl font-semibold sm:text-2xl">Ofertas</span>
            <span className="shrink-0 rounded-full bg-primary/25 px-3 py-1 font-Manrope text-xs text-bg-light sm:text-sm">
              {formatCount(offerCount)}
            </span>
          </button>

          {families === null &&
            Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                aria-hidden="true"
                className="min-h-28 animate-pulse rounded-2xl bg-bg-dark sm:min-h-32"
              />
            ))}

          {families?.map(({ name, count: amount, image: uploaded }) => {
            const image = familyImage(name, uploaded);
            return (
              <button
                type="button"
                key={name}
                onClick={() => handleNavigate(name)}
                aria-label={`${name}, ${formatCount(amount)}`}
                className="flex min-h-28 flex-col items-start justify-end gap-1 rounded-2xl bg-[linear-gradient(to_top,#F2EBE3_0%,#F2EBE3_25%,#D8CAB8_100%)] p-3 text-left shadow-md transition hover:brightness-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark sm:min-h-32 sm:p-4">
                <span className="mb-auto self-end">
                  {image ? (
                    <img
                      src={image}
                      alt=""
                      aria-hidden="true"
                      className="h-12 w-12 object-contain"
                    />
                  ) : (
                    <LeafCategory
                      aria-hidden="true"
                      className="h-6 w-6 text-primary-dark/70"
                    />
                  )}
                </span>
                <span className="text-lg font-semibold leading-tight sm:text-lg">
                  {name}
                </span>
                <span className="font-Manrope text-xs text-black sm:text-sm">
                  {formatCount(amount)}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => handleNavigate("Todo")}
            aria-label={`Todo, ${formatCount(total)}`}
            className="flex min-h-28 flex-col justify-end gap-1 rounded-2xl bg-[linear-gradient(to_top,#F2EBE3_0%,#F2EBE3_25%,#D8CAB8_100%)] p-3 text-left text-black shadow-md transition hover:brightness-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark sm:min-h-32 sm:p-4">
            <span className="text-base font-semibold leading-tight sm:text-lg">
              Todo
            </span>
            <span className="font-Manrope text-xs text-black sm:text-sm">
              {formatCount(total)}
            </span>
          </button>
        </div>
      </section>
    </main>
  );
}
