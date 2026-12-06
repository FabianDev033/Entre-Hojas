import { LeafBg } from "../../assets/icons";

const leaves = [
  "-left-10 -top-9 rotate-[60deg]",
  "left-[30%] -top-3 rotate-[90deg]",
  "-right-12 top-0 rotate-[0deg]",
  "left-[3%] top-[55%] rotate-[0deg] scale-x-[-1]",
  "right-[13%] -bottom-[20%] rotate-[0deg]",
];

export default function LeafGradientBackground() {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 -top-16 bottom-0 overflow-hidden h-130"
      aria-hidden="true">
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,#A8C09A_0%,#A8C09A_40%,#F5F1E8_100%)]" />
      {[0, 1].map((set) => (
        <div
          key={set}
          className={`absolute inset-x-0 h-1/2 ${set === 1 ? "top-90" : "top-0"}`}>
          {leaves.map((position) => (
            <LeafBg
              key={position}
              className={`absolute h-24 w-24 text-[#F5F1E8] opacity-70 sm:h-32 sm:w-32 ${position}`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
