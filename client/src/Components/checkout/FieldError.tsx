import { NoticeIcon } from "../common/Notice";

/** Aviso de un dato que falta, pegado al campo que hay que corregir. */
export default function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} className="flex animate-fade-in items-start gap-2 font-Manrope text-sm font-semibold text-cancel">
      <NoticeIcon tone="error" />
      {children}
    </p>
  );
}
