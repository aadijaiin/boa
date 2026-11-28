import type { ReactNode } from "react";

type Side = "top" | "bottom" | "left";

const BUBBLE: Record<Side, string> = {
  top: "bottom-full left-1/2 mb-2 -translate-x-1/2 translate-y-1 group-hover/tip:translate-y-0 group-focus-within/tip:translate-y-0",
  bottom: "top-full left-1/2 mt-2 -translate-x-1/2 -translate-y-1 group-hover/tip:translate-y-0 group-focus-within/tip:translate-y-0",
  left: "right-full top-1/2 mr-2 -translate-y-1/2 translate-x-1 group-hover/tip:translate-x-0 group-focus-within/tip:translate-x-0",
};

const ARROW: Record<Side, string> = {
  top: "top-full left-1/2 -mt-1 -translate-x-1/2",
  bottom: "bottom-full left-1/2 -mb-1 -translate-x-1/2",
  left: "left-full top-1/2 -ml-1 -translate-y-1/2",
};

// CSS-only tooltip: shows on hover after a short delay, and immediately on keyboard focus.
export function Tooltip({
  label,
  children,
  side = "top",
  align = "center",
  wide = false,
  className = "",
}: {
  label: ReactNode;
  children: ReactNode;
  side?: Side;
  align?: "center" | "end";
  wide?: boolean;
  className?: string;
}) {
  const end = align === "end" && side !== "left";
  const bubble = end ? BUBBLE[side].replace("left-1/2", "").replace("-translate-x-1/2", "") + " right-0" : BUBBLE[side];
  const arrow = end ? ARROW[side].replace("left-1/2", "").replace("-translate-x-1/2", "") + " right-3" : ARROW[side];
  return (
    <span className={`group/tip relative inline-flex ${className}`}>
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute z-[600] scale-95 rounded-lg bg-[#1f3b5a] px-2.5 py-1.5 text-[12px] leading-snug font-semibold text-white opacity-0 shadow-[0_3px_0_rgb(0_0_0/0.15)] transition duration-150 group-hover/tip:scale-100 group-hover/tip:opacity-100 group-hover/tip:delay-150 group-focus-within/tip:scale-100 group-focus-within/tip:opacity-100 ${
          wide ? "w-max max-w-[240px] text-left font-medium" : "whitespace-nowrap"
        } ${bubble}`}
      >
        {label}
        <span className={`absolute size-2 rotate-45 bg-[#1f3b5a] ${arrow}`} />
      </span>
    </span>
  );
}
