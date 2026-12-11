import axios from "axios";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Plant } from "../../Components/mainLayout/ProductList";
import { LeafCategory } from "../../assets/icons";
import { API_BASE_URL } from "../../utils/apiBaseUrl";

const families = [
  "Anturio",
  "Calathea",
  "Maranta",
  "Monstera",
  "Philodendro",
  "Potus",
  "Singonio",
];

export default function Category() {
  const navigate = useNavigate();
  const [plants, setPlants] = useState<Plant[] | null>(null);
  const [countsError, setCountsError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    axios
      .get<Plant[]>(`${API_BASE_URL}/api/plantas/familia/AllPlants`, {
        signal: controller.signal,
      })
      .then(({ data }) => setPlants(data))
      .catch((error: unknown) => {
        if (!axios.isCancel(error)) setCountsError(true);
      });

    return () => controller.abort();
  }, []);

  const countFamily = (family: string) =>
    plants?.filter((plant) => plant.family === family).length;
  const offerCount = plants?.filter((plant) =>
    (plant.labels ?? [plant.label]).includes("oferta"),
  ).length;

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

          {families.map((name) => {
            const amount = countFamily(name);
            return (
              <button
                type="button"
                key={name}
                onClick={() => handleNavigate(name)}
                aria-label={`${name}, ${formatCount(amount)}`}
                className="flex min-h-28 flex-col items-start justify-end gap-1 rounded-2xl bg-[linear-gradient(to_top,#F2EBE3_0%,#F2EBE3_25%,#D8CAB8_100%)] p-3 text-left shadow-md transition hover:brightness-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark sm:min-h-32 sm:p-4">
                <span className="mb-auto self-end">
                  <LeafCategory
                    aria-hidden="true"
                    className="h-6 w-6 text-primary-dark/70"
                  />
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
            aria-label={`Todo, ${formatCount(plants?.length)}`}
            className="flex min-h-28 flex-col justify-end gap-1 rounded-2xl bg-[linear-gradient(to_top,#F2EBE3_0%,#F2EBE3_25%,#D8CAB8_100%)] p-3 text-left text-black shadow-md transition hover:brightness-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark sm:min-h-32 sm:p-4">
            <span className="text-base font-semibold leading-tight sm:text-lg">
              Todo
            </span>
            <span className="font-Manrope text-xs text-bg-light/85 sm:text-sm">
              {formatCount(plants?.length)}
            </span>
          </button>
        </div>
      </section>
    </main>
  );
}
