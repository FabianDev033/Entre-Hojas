import type { SVGProps } from "react";

export default function Ruler(props: SVGProps<SVGSVGElement>) {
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
      <path d="M12 3v18M8.5 6.5 12 3l3.5 3.500M8.5 17.5 12 21l3.5-3.5" />
    </svg>
  );
}
