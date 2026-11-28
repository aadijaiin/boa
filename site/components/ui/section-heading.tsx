import type { ReactNode } from "react";
import { Reveal } from "./reveal";

export function SectionHeading({
  eyebrow,
  title,
  children,
  align = "center",
}: {
  eyebrow: string;
  title: ReactNode;
  children?: ReactNode;
  align?: "center" | "left";
}) {
  const centered = align === "center";
  return (
    <Reveal className={centered ? "mx-auto max-w-[620px] text-center" : "max-w-[520px]"}>
      <span className="inline-flex items-center gap-2 rounded-full border-2 border-white bg-[#e7f4fb] px-3 py-1 text-[12px] font-semibold tracking-[0.08em] text-[#2f7fb0] uppercase shadow-[0_2px_0_rgb(31_59_90/0.08)]">
        <svg viewBox="0 0 2 2" width={8} height={8} shapeRendering="crispEdges" aria-hidden>
          <rect width={1} height={1} fill="#45b4ee" />
          <rect x={1} y={1} width={1} height={1} fill="#45b4ee" />
          <rect x={1} width={1} height={1} fill="#a3dbf6" />
          <rect y={1} width={1} height={1} fill="#a3dbf6" />
        </svg>
        {eyebrow}
      </span>
      <h2 className="mt-4 text-[34px] leading-[1.05] font-semibold tracking-[-0.035em] text-[#1f3b5a] sm:text-[46px]">
        {title}
      </h2>
      {children && <p className="mt-4 text-[17px] leading-[1.7] text-[#2c4560]">{children}</p>}
    </Reveal>
  );
}
