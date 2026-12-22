import type { ReactNode } from "react";

/** Mensaje dentro de la pantalla (error, guardado, aviso). Mismos colores que los avisos flotantes. */
export type NoticeTone = "error" | "success" | "info" | "warning";

const tones: Record<NoticeTone, string> = {
  error: "border-cancel/30 bg-cancel/10 text-cancel",
  success: "border-primary-dark/30 bg-primary-dark/10 text-primary-dark",
  info: "border-plum/30 bg-plum/10 text-plum",
  warning: "border-warn/40 bg-warn/10 text-warn",
};

export function NoticeIcon({ tone }: { tone: NoticeTone }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mt-px size-5 shrink-0">
      {tone === "warning" ? (
        <path d="M12 3.5 2.5 20h19L12 3.5ZM12 10v4.5M12 17.2v.1" />
      ) : (
        <>
          <circle cx="12" cy="12" r="9" />
          {tone === "success" && <path d="m8 12.5 2.8 2.8L16.5 9.5" />}
          {tone === "error" && <path d="M12 7.5v5.5M12 16.3v.1" />}
          {tone === "info" && <path d="M12 11v5.5M12 7.7v.1" />}
        </>
      )}
    </svg>
  );
}

export default function Notice({
  tone = "error",
  children,
  action,
  className = "",
}: {
  tone?: NoticeTone;
  children: ReactNode;
  /** Botones o links que van debajo del texto (por ejemplo "Reintentar"). */
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 font-Manrope text-sm ${tones[tone]} ${className}`}>
      <NoticeIcon tone={tone} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div>{children}</div>
        {action && <div className="flex flex-wrap gap-4">{action}</div>}
      </div>
    </div>
  );
}
