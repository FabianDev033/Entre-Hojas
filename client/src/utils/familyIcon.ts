import {
  AnturioIcon,
  CalatheaIcon,
  MarantaIcon,
  MonsteraIcon,
  PhilodendroIcon,
  PotusIcon,
  SingonioIcon,
} from "../assets/images";
import { productImageUrl } from "./productImage";

// Ilustraciones de las familias que ya tienen una. Las demás usan el ícono de hoja genérico.
const icons: Record<string, string> = {
  anturio: AnturioIcon,
  calathea: CalatheaIcon,
  maranta: MarantaIcon,
  monstera: MonsteraIcon,
  philodendro: PhilodendroIcon,
  philodendron: PhilodendroIcon,
  filodendro: PhilodendroIcon,
  potus: PotusIcon,
  singonio: SingonioIcon,
};

const normalize = (name: string) =>
  name.trim().toLocaleLowerCase("es").normalize("NFD").replace(/[̀-ͯ]/g, "");

export function familyIcon(name: string): string | undefined {
  return icons[normalize(name)];
}

/** Imagen de la categoría: la que subió Pedro en el panel, si no la ilustración fija. */
export function familyImage(name: string, uploaded: string | null): string | undefined {
  return productImageUrl(uploaded) ?? familyIcon(name);
}
