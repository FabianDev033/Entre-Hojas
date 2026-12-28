import type { SVGProps } from "react";

export default function House(props: SVGProps<SVGSVGElement>) {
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
      <path d="M4 11.5 12 4.500l8 7M6 10v9.500h12V10" />
      <path d="M10 19.500v-5h4v5" />
    </svg>
  );
}
