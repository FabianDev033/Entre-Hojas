import type { SVGProps } from "react";

export default function Paw(props: SVGProps<SVGSVGElement>) {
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
      <path d="M12 11.5c-2.6 0-5.2 3-5.2 5.3 0 1.6 1.2 2.5 2.5 2.5 1 0 1.7-.5 2.7-.5s1.7.5 2.7.5c1.3 0 2.5-.9 2.5-2.5 0-2.3-2.6-5.3-5.2-5.300Z" />
      <ellipse cx="5" cy="11" rx="1.5" ry="2" />
      <ellipse cx="9.2" cy="6.7" rx="1.6" ry="2.2" />
      <ellipse cx="14.8" cy="6.7" rx="1.6" ry="2.2" />
      <ellipse cx="19" cy="11" rx="1.5" ry="2" />
    </svg>
  );
}
