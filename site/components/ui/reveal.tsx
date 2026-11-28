"use client";

import type { ReactNode } from "react";
import { useInView } from "./use-in-view";

// Fades and lifts its children in the first time they scroll into view.
export function Reveal({
  children,
  delay = 0,
  className = "",
  as: Tag = "div",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "li";
}) {
  const [ref, inView] = useInView<HTMLDivElement & HTMLLIElement>({ threshold: 0.15 });
  return (
    <Tag
      ref={ref}
      className={`reveal ${inView ? "is-shown" : ""} ${className}`}
      style={{ transitionDelay: inView ? `${delay}ms` : undefined }}
    >
      {children}
    </Tag>
  );
}
