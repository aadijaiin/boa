"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useInView } from "../ui/use-in-view";

// Shared pieces for the ASCII theme: text effects, loaders, boxes, buttons, tooltips.

export const C = {
  bg: "#0b0d0a",
  fg: "#cfe3c4",
  dim: "#5d6b57",
  faint: "#2a3327",
  green: "#7bdc65",
  amber: "#ffb347",
  red: "#ff6b6b",
  cyan: "#67e8f9",
  pink: "#f9a8d4",
  violet: "#c4b5fd",
  blue: "#93c5fd",
  white: "#f4f4ee",
};

const GLYPHS = "!<>-_\\/[]{}=+*^?#%$&@01";
const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Decodes text from random glyphs, left to right, when it scrolls into view (or when `play` turns true). */
export function Scramble({ text, className = "", play, speed = 1.6 }: { text: string; className?: string; play?: boolean; speed?: number }) {
  const [ref, inView] = useInView<HTMLSpanElement>({ threshold: 0.4 });
  const [out, setOut] = useState(text);
  const go = play ?? inView;

  useEffect(() => {
    if (!go || reducedMotion()) return;
    let frame = 0;
    const id = window.setInterval(() => {
      frame++;
      const done = Math.floor(frame / speed);
      setOut(
        text
          .split("")
          .map((ch, i) => (ch === " " || i < done ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
          .join(""),
      );
      if (done >= text.length) window.clearInterval(id);
    }, 28);
    return () => window.clearInterval(id);
  }, [go, text, speed]);

  return (
    <span ref={ref} className={className} aria-label={text}>
      <span aria-hidden>{out}</span>
    </span>
  );
}

/** Types text out a few characters at a time. */
export function Typewriter({
  text,
  play = true,
  cps = 40,
  cursor = true,
  onDone,
  className = "",
}: {
  text: string;
  play?: boolean;
  cps?: number;
  cursor?: boolean;
  onDone?: () => void;
  className?: string;
}) {
  const [n, setN] = useState(0);
  const done = useRef(onDone);

  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    if (!play) return;
    let i = reducedMotion() ? text.length : 0;
    const id = window.setInterval(() => {
      i = Math.min(text.length, i + 1);
      setN(i);
      if (i >= text.length) {
        window.clearInterval(id);
        done.current?.();
      }
    }, 1000 / cps);
    return () => window.clearInterval(id);
  }, [play, text, cps]);

  return (
    <span className={className}>
      {text.slice(0, n)}
      {cursor && <Cursor />}
    </span>
  );
}

export function Cursor({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`ascii-blink ${className}`}>▌</span>;
}

const BRAILLE = "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏";
const LINE = "|/-\\";

/** A one-character spinner. */
export function Spinner({ kind = "braille", className = "" }: { kind?: "braille" | "line"; className?: string }) {
  const frames = kind === "braille" ? BRAILLE : LINE;
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setI((v) => (v + 1) % frames.length), 80);
    return () => window.clearInterval(id);
  }, [frames]);
  return (
    <span role="status" aria-label="Loading" className={className}>
      {frames[i]}
    </span>
  );
}

/** [#######.....] style bar. */
export function Bar({ value, width = 20, className = "", fill = "#", empty = "." }: { value: number; width?: number; className?: string; fill?: string; empty?: string }) {
  const k = Math.round(Math.max(0, Math.min(1, value)) * width);
  return (
    <span className={className}>
      [<span style={{ color: C.green }}>{fill.repeat(k)}</span>
      <span style={{ color: C.faint }}>{empty.repeat(width - k)}</span>]
    </span>
  );
}

/** Skeleton line: a ░ run with a ▒▓▒ highlight sweeping across it. */
export function Shimmer({ width = 24, className = "" }: { width?: number; className?: string }) {
  const [p, setP] = useState(0);
  useEffect(() => {
    if (reducedMotion()) return;
    const id = window.setInterval(() => setP((v) => (v + 1) % (width + 6)), 45);
    return () => window.clearInterval(id);
  }, [width]);
  const chars = Array.from({ length: width }, (_, i) => {
    const d = Math.abs(i - (p - 3));
    return d === 0 ? "▓" : d === 1 ? "▒" : "░";
  });
  return (
    <span aria-hidden className={className} style={{ color: C.faint }}>
      {chars.join("")}
    </span>
  );
}

/** A box framed with box-drawing characters that stretch to any size. */
export function Box({
  children,
  title,
  className = "",
  color = C.dim,
  double = false,
}: {
  children: ReactNode;
  title?: ReactNode;
  className?: string;
  color?: string;
  double?: boolean;
}) {
  const [tl, tr, bl, br, h, v] = double ? ["╔", "╗", "╚", "╝", "═", "║"] : ["┌", "┐", "└", "┘", "─", "│"];
  return (
    <div className={`relative ${className}`}>
      <div aria-hidden className="pointer-events-none absolute inset-0 select-none" style={{ color }}>
        <span className="absolute top-0 left-0">{tl}</span>
        <span className="absolute top-0 right-0">{tr}</span>
        <span className="absolute bottom-0 left-0">{bl}</span>
        <span className="absolute right-0 bottom-0">{br}</span>
        <span className="absolute top-0 right-[1ch] left-[1ch] overflow-hidden whitespace-nowrap">{h.repeat(400)}</span>
        <span className="absolute right-[1ch] bottom-0 left-[1ch] overflow-hidden whitespace-nowrap">{h.repeat(400)}</span>
        <span className="absolute top-[1lh] bottom-[1lh] left-0 w-[1ch] overflow-hidden break-all whitespace-pre-wrap">{v.repeat(300)}</span>
        <span className="absolute top-[1lh] right-0 bottom-[1lh] w-[1ch] overflow-hidden break-all whitespace-pre-wrap">{v.repeat(300)}</span>
      </div>
      {title && (
        <span className="absolute top-0 left-[2ch] z-[1] bg-[var(--ascii-bg)] px-[1ch] whitespace-nowrap" style={{ color: C.fg }}>
          {title}
        </span>
      )}
      <div className="px-[2ch] py-[1lh]">{children}</div>
    </div>
  );
}

/** [ label ] button that inverts on hover. Renders a link when given href. */
export function Btn({
  children,
  href,
  onClick,
  primary = false,
  disabled = false,
  className = "",
  type = "button",
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  primary?: boolean;
  disabled?: boolean;
  className?: string;
  type?: "button" | "submit";
}) {
  const cls = `ascii-btn inline-flex items-center gap-[1ch] whitespace-nowrap px-[1ch] py-[0.15lh] transition-colors duration-100 ${
    primary ? "ascii-btn-primary" : ""
  } ${disabled ? "pointer-events-none opacity-50" : ""} ${className}`;
  const inner = (
    <>
      <span aria-hidden>[</span>
      {children}
      <span aria-hidden>]</span>
    </>
  );
  return href ? (
    <a href={href} className={cls}>
      {inner}
    </a>
  ) : (
    <button type={type} onClick={onClick} disabled={disabled} className={cls}>
      {inner}
    </button>
  );
}

/** ASCII tooltip: shows on hover after a beat, and on keyboard focus. */
export function Tip({ label, children, align = "center" }: { label: ReactNode; children: ReactNode; align?: "center" | "end" | "start" }) {
  const pos = align === "end" ? "right-0" : align === "start" ? "left-0" : "left-1/2 -translate-x-1/2";
  return (
    <span className="group/tip relative inline-flex">
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute bottom-full z-50 mb-[0.4lh] w-max max-w-[34ch] border border-dashed px-[1ch] py-[0.2lh] text-[0.85em] leading-snug opacity-0 transition-opacity duration-100 group-hover/tip:opacity-100 group-hover/tip:delay-150 group-focus-within/tip:opacity-100 ${pos}`}
        style={{ background: C.bg, color: C.fg, borderColor: C.green }}
      >
        <span style={{ color: C.green }}>?</span> {label}
      </span>
    </span>
  );
}

/** Counts up to a number, scrambling the digits that haven't settled yet. */
export function CountUp({ to, play, format = (n) => String(n) }: { to: number; play: boolean; format?: (n: number) => string }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!play) return;
    const start = performance.now();
    const ms = reducedMotion() ? 0 : 1100;
    let raf = 0;
    const tick = (now: number) => {
      const p = ms ? Math.min(1, (now - start) / ms) : 1;
      setV(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [play, to]);
  return <span className="tabular-nums">{format(v)}</span>;
}

export const FIGLET_BOA = [
  " _                 ",
  "| |__   ___   __ _ ",
  "| '_ \\ / _ \\ / _` |",
  "| |_) | (_) | (_| |",
  "|_.__/ \\___/ \\__,_|",
];
