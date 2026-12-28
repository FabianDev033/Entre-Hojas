import type { SVGProps } from "react";

export default function Shield(props: SVGProps<SVGSVGElement>) {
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
      <path d="M12 3 5 5.800v5.400c0 4.5 2.9 7.9 7 9.8 4.1-1.9 7-5.3 7-9.800V5.800L12 3Z" />
      <path d="m9 12 2.2 2.200L15.2 10" />
    </svg>
  );
}
