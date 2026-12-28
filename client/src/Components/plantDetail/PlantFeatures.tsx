import type { ComponentType, SVGProps } from "react";
import { Drop, Globe, House, Paw, Ruler, Shield, Sun } from "../../assets/icons";

interface PlantFeaturesProps {
  iluminacion: string | null;
  cuidado: string | null;
  petFriendly: boolean | null;
  tamano: string | null;
  resistencia: string | null;
  tipo: string | null;
  origen: string | null;
}

interface Feature {
  label: string;
  value: string | null;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  warning?: boolean;
}

/** Hasta acá entra en media columna del celu; lo más largo ocupa todo el ancho. */
const SHORT_VALUE = 18;

/** Características cargadas, primero las que deciden la compra. Las vacías no se muestran. */
export default function PlantFeatures(plant: PlantFeaturesProps) {
  const pets = plant.petFriendly == null ? null : plant.petFriendly ? "Apta" : "No apta";
  const care: Feature[] = [
    { label: "Luz que necesita", value: plant.iluminacion, Icon: Sun },
    { label: "Cuidados", value: plant.cuidado, Icon: Drop },
    { label: "Mascotas", value: pets, Icon: Paw, warning: plant.petFriendly === false },
    { label: "Tamaño", value: plant.tamano, Icon: Ruler },
    { label: "Resistencia", value: plant.resistencia, Icon: Shield },
  ];
  const origin: Feature = { label: "Origen", value: plant.origen, Icon: Globe };
  const hasValue = ({ value }: Feature) => Boolean(value?.trim());
  // Todas son "Interior": sola no ayuda a elegir y dejaría un apartado con un dato.
  if (![...care, origin].some(hasValue)) return null;
  const features = [...care, { label: "Tipo", value: plant.tipo, Icon: House }, origin].filter(hasValue);

  return (
    <section aria-labelledby="plant-features" className="flex flex-col gap-4 border-t border-black/10 pt-6">
      <h2 id="plant-features" className="font-Outfit text-xl font-medium text-black">
        Detalles de producto
      </h2>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
        {features.map(({ label, value, Icon, warning }: Feature) => (
          // El ícono va dentro del dt: un dl solo admite un nivel de div.
          <div key={label} className={`relative min-w-0 pl-13 font-Manrope ${(value?.length ?? 0) > SHORT_VALUE ? "col-span-2" : ""}`}>
            <dt className="text-sm leading-5 text-black/70">
              <span
                aria-hidden="true"
                className={`absolute top-0 left-0 flex size-10 items-center justify-center rounded-full ${warning ? "bg-cancel/10 text-cancel" : "bg-primary/25 text-primary-dark"}`}>
                <Icon className="size-5" />
              </span>
              {label}
            </dt>
            <dd className={`text-base leading-6 font-semibold wrap-break-word ${warning ? "text-cancel" : "text-black"}`}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
