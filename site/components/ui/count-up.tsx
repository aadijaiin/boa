"use client";

import { useEffect, useState } from "react";
import { useInView } from "./use-in-view";

// Counts from 0 to `to` with an ease-out, starting when it scrolls into view (or when `play` turns true).
export function CountUp({
  to,
  decimals = 0,
  prefix = "",
  suffix = "",
  duration = 1200,
  play,
  locale = "en-US",
}: {
  to: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  play?: boolean;
  locale?: string;
}) {
  const [ref, inView] = useInView<HTMLSpanElement>({ threshold: 0.5 });
  const [value, setValue] = useState(0);
  const go = play ?? inView;

  useEffect(() => {
    if (!go) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const ms = reduced ? 0 : duration;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = ms ? Math.min(1, (now - start) / ms) : 1;
      setValue(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [go, to, duration]);

  const text = value.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {text}
      {suffix}
    </span>
  );
}
