import type { SVGProps } from "react";

/** Carrito de línea fina, para ir al lado de Search y Share sin verse más pesado. */
export default function CartLine(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M2.6 3.6h2.5a.6.6 0 0 1 .59.48l2.03 9.9a2 2 0 0 0 1.96 1.6h8.1a2 2 0 0 0 1.95-1.57l1.42-6.3a.6.6 0 0 0-.59-.73H6.3"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="9.6" cy="19.4" r="1.3" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="17.6" cy="19.4" r="1.3" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}
