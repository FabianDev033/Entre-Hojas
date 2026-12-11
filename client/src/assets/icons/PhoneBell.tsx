import type { SVGProps } from "react";

/** Celular con un aviso; con `off` se tacha (notificaciones apagadas). */
export default function PhoneBell({ off = false, ...props }: SVGProps<SVGSVGElement> & { off?: boolean }) {
  return (
    <svg
      {...props}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg">
      <rect x="6" y="3" width="10" height="18" rx="2" />
      <path d="M10 18h2" />
      {off ? <path d="M4 4l16 16" /> : <circle cx="17.5" cy="6" r="2.5" fill="currentColor" stroke="none" />}
    </svg>
  );
}
