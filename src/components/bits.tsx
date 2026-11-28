"use client";

import { Pixel } from "@/components/pixel";

import {
  BadgePercent, Bot, Cpu, Database, Gauge, Landmark, ListChecks, Mail, Milk, ScrollText, ShieldCheck, Truck, Wallet,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/format";

const ICONS: Record<string, LucideIcon> = { BadgePercent, Bot, Cpu, Database, Gauge, Landmark, ListChecks, Mail, Milk, ScrollText, ShieldCheck, Truck, Wallet };

export function AgentIcon({ icon, className }: { icon: string; className?: string }) {
  const I = ICONS[icon] ?? Bot;
  return <I className={className} />;
}

/** Our avatar: a rounded tile in the agent's colour with a small "eye" bar — friendly, not a person. */
export function AgentAvatar({ icon, color, size = 40, status, role }: { icon: string; color: string; size?: number; status?: string; role?: string }) {
  if (role) {
    const mood = status === "working" ? "working" : status === "waiting" ? "waiting" : "idle";
    return (
      <div className="relative shrink-0 rounded-[30%]" style={{ width: size, height: size, background: `color-mix(in srgb, ${color} 14%, var(--panel))` }}>
        <Pixel role={role} size={size} mood={size >= 32 ? mood : "idle"} />
        {status && status !== "idle" && size >= 24 && (
          <span
            className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white"
            style={{ background: status === "working" ? "var(--teal)" : status === "waiting" ? "var(--saffron)" : "var(--ink-3)" }}
          />
        )}
      </div>
    );
  }
  return (
    <div
      className={cn(
        "relative grid place-items-center rounded-[30%] text-white shrink-0",
        status === "working" && "pulse-teal",
        status === "waiting" && "pulse-saffron",
      )}
      style={{ width: size, height: size, background: `linear-gradient(145deg, ${color}, ${shade(color, -18)})`, boxShadow: `inset 0 -3px 0 ${shade(color, -30)}` }}
    >
      <AgentIcon icon={icon} className="opacity-95" />
      {status && status !== "idle" && (
        <span
          className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white"
          style={{ background: status === "working" ? "var(--teal)" : status === "waiting" ? "var(--saffron)" : "var(--ink-3)" }}
        />
      )}
    </div>
  );
}

function shade(hex: string, pct: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (pct / 100) * 255)));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

export const TONE: Record<string, { dot: string; text: string; bg: string }> = {
  ok: { dot: "var(--leaf)", text: "text-leaf", bg: "bg-leaf-soft" },
  bad: { dot: "var(--rose)", text: "text-rose", bg: "bg-rose-soft" },
  warn: { dot: "var(--saffron)", text: "text-saffron", bg: "bg-saffron-soft" },
  muted: { dot: "var(--ink-3)", text: "text-ink-3", bg: "bg-paper" },
};

export function Dot({ tone = "ok", className }: { tone?: string; className?: string }) {
  return <span className={cn("inline-block h-2 w-2 rounded-full shrink-0", className)} style={{ background: TONE[tone]?.dot ?? "var(--ink-3)" }} />;
}

const STATUS: Record<string, { label: string; cls: string }> = {
  QUEUED: { label: "Queued", cls: "bg-paper text-ink-2" },
  WORKING: { label: "Working", cls: "bg-teal-soft text-teal" },
  NEEDS_YOU: { label: "Needs you", cls: "bg-saffron-soft text-saffron" },
  DONE: { label: "Done", cls: "bg-leaf-soft text-leaf" },
};

export function StatusChip({ status, resolution }: { status: string; resolution?: string | null }) {
  const s = STATUS[status] ?? { label: status, cls: "bg-paper text-ink-2" };
  const label = status === "DONE" && resolution ? { clean: "Clean", accepted: "Accepted by rule", executed: "Resolved", rejected: "Rejected", blocked: "Blocked" }[resolution] ?? s.label : s.label;
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium", s.cls, resolution === "rejected" && "bg-rose-soft text-rose")}>{label}</span>;
}

export const CARD_LABEL: Record<string, string> = {
  sources: "Sources",
  findings: "Findings",
  contract: "Contract",
  rule: "Rulebook",
  approval: "Needs you",
  rework: "Rework",
  letter: "Sent",
  denied: "Blocked",
  human: "You",
};

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
        <circle cx="12" cy="12" r="3.2" fill="var(--saffron)" />
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <circle key={a} cx={(12 + 8 * Math.cos((a * Math.PI) / 180)).toFixed(2)} cy={(12 + 8 * Math.sin((a * Math.PI) / 180)).toFixed(2)} r="2.1" fill="var(--ink)" />
        ))}
      </svg>
      <span className="font-display text-[26px] leading-none tracking-tight" style={{ fontFamily: "var(--font-display)" }}>boa</span>
    </span>
  );
}
