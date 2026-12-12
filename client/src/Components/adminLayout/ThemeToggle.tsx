import { Moon, Sun } from "../../assets/icons";
import { useAdminTheme } from "../../hooks/useAdminTheme";

/** Botón sol/luna del panel. `label` muestra el texto al lado (menú de la PC). */
export default function ThemeToggle({
  className = "",
  label = false,
}: {
  className?: string;
  label?: boolean;
}) {
  const { theme, toggle } = useAdminTheme();
  const dark = theme === "dark";
  const text = dark ? "Tema claro" : "Tema oscuro";
  const Icon = dark ? Sun : Moon;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label ? undefined : text}
      aria-pressed={dark}
      title={text}
      className={`flex cursor-pointer items-center gap-3 transition-colors duration-200 hover:text-alt-dark ${className}`}>
      <Icon aria-hidden="true" className="size-6 shrink-0" />
      {label && text}
    </button>
  );
}
