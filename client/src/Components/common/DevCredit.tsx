import { DEVELOPER } from "../../utils/developer";

type DevCreditProps = {
  /** Texto antes del nombre, ej. "Desarrollado por". */
  prefix?: string;
  className?: string;
};

/** "Desarrollado por Fabián Barzola", con el nombre linkeado a LinkedIn. Hereda color y tamaño. */
export default function DevCredit({ prefix = "Desarrollado por", className = "" }: DevCreditProps) {
  return (
    <span className={className}>
      {prefix}{" "}
      <a
        href={DEVELOPER.url}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium underline decoration-current/30 underline-offset-4 transition hover:text-black/80 hover:decoration-current focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current">
        {DEVELOPER.name}
      </a>
    </span>
  );
}
