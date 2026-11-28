"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { ScreenKind } from "./desk";

// Pop-up "peeks" at what each agent has on screen. Each one loops on its own.

function Window({ app, children }: { app: string; children: ReactNode }) {
  return (
    <div className="w-[184px] overflow-hidden rounded-xl border-2 border-white bg-white text-left shadow-[0_4px_0_rgb(31_59_90/0.18)] ring-1 ring-[#1f3b5a]/10">
      <div className="flex items-center gap-1.5 border-b border-[#1f3b5a]/8 bg-[#f6f8fa] px-2 py-1">
        <span className="size-1.5 rounded-full bg-[#ff9fbd]" />
        <span className="size-1.5 rounded-full bg-[#ffd95c]" />
        <span className="size-1.5 rounded-full bg-[#9bd551]" />
        <span className="ml-1 truncate text-[10px] font-semibold text-[#1f3b5a]/60">{app}</span>
      </div>
      <div className="p-2 text-[10.5px] leading-snug text-[#1f3b5a]">{children}</div>
    </div>
  );
}

// Advances a counter on an interval, wrapping at `max`.
function useTicker(ms: number, max: number) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setN((v) => (v + 1) % max), ms);
    return () => window.clearInterval(id);
  }, [ms, max]);
  return n;
}

function Sync() {
  const t = useTicker(140, 60);
  const sources = ["Yotta invoices", "GST portal", "DMS sales", "GPS trips"];
  return (
    <Window app="Data sync · 9 sources">
      <div className="space-y-1.5">
        {sources.map((s, i) => {
          const pct = Math.max(0, Math.min(100, (t - i * 8) * 4));
          return (
            <div key={s}>
              <div className="flex justify-between">
                <span>{s}</span>
                <span className={pct === 100 ? "font-bold text-[#3f8a2f]" : "text-[#1f3b5a]/50 tabular-nums"}>{pct === 100 ? "✓" : `${pct}%`}</span>
              </div>
              <div className="mt-0.5 h-1 rounded-full bg-[#1f3b5a]/10">
                <div className="h-full rounded-full bg-[#7bbf38]" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </Window>
  );
}

const LOG = ["$ pull yotta --node n09", "drained   02:14", "billed to 16:38", "⚠ 14.4 hrs after drain", "flag → Contract Analyst"];

function Terminal() {
  const t = useTicker(800, LOG.length + 3);
  return (
    <Window app="cluster-logs — n09">
      <div className="-m-2 min-h-[78px] bg-[#1f3b5a] p-2 font-mono text-[10px] text-[#9bd551]">
        {LOG.slice(0, Math.min(t + 1, LOG.length)).map((l) => (
          <div key={l} className={l.startsWith("⚠") ? "text-[#ffd95c]" : undefined}>
            {l}
          </div>
        ))}
        <span className="scr-blink inline-block h-2.5 w-1.5 translate-y-0.5 bg-[#9bd551]" />
      </div>
    </Window>
  );
}

function Doc() {
  const t = useTicker(1400, 4);
  return (
    <Window app="MSA · Yotta Shakti Cloud">
      <p className="font-bold">§{4 + t}.{t + 1} Billing</p>
      <div className="mt-1 space-y-1">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`h-1.5 rounded-sm transition-colors duration-300 ${i === t ? "bg-[#ffd95c]" : "bg-[#1f3b5a]/12"}`}
            style={{ width: `${[92, 80, 96, 64][i]}%` }}
          />
        ))}
      </div>
      <p className="mt-1.5 text-[#2f7fb0]">Citing clause {t + 1} of 4…</p>
    </Window>
  );
}

const ROWS = [
  ["Cash", "110.6"],
  ["Receivables", "20.4"],
  ["Payables", "−7.3"],
  ["GST payable", "−1.1"],
];

function Sheet() {
  const t = useTicker(900, ROWS.length + 2);
  return (
    <Window app="Balance sheet · Nov">
      <table className="w-full tabular-nums">
        <tbody>
          {ROWS.map(([k, v], i) => (
            <tr key={k} className={`transition-colors ${i === t ? "bg-[#e7f4fb]" : ""}`}>
              <td className="py-0.5 pl-1">{k}</td>
              <td className="pr-1 text-right">
                ₹{v}Cr {i < t && <span className="text-[#3f8a2f]">✓</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={`mt-1 text-right font-bold transition-opacity ${t >= ROWS.length ? "text-[#3f8a2f] opacity-100" : "opacity-0"}`}>
        Balanced ✓
      </p>
    </Window>
  );
}

function Trips() {
  const t = useTicker(90, 60);
  const shown = Math.min(42, t);
  return (
    <Window app="Trips · PCC/26/1189">
      <div className="grid grid-cols-14 gap-[2px]">
        {Array.from({ length: 42 }, (_, i) => (
          <span
            key={i}
            className="aspect-square rounded-[1px] transition-colors"
            style={{ backgroundColor: i >= shown ? "#1f3b5a1a" : i < 36 ? "#7bbf38" : "#e5484d" }}
          />
        ))}
      </div>
      <p className="mt-1.5 flex justify-between font-semibold">
        <span>GPS-confirmed</span>
        <span className="tabular-nums">{Math.min(shown, 36)}/42</span>
      </p>
    </Window>
  );
}

const BODY = "Hi team, your GSTR-1 for October isn't on the portal yet. ₹2.16L of our input credit depends on it. Could you file by Friday?";

function Email() {
  const t = useTicker(45, BODY.length + 50);
  const sent = t >= BODY.length + 10;
  return (
    <Window app="New message">
      <p className="text-[#1f3b5a]/55">
        To: <span className="text-[#1f3b5a]">billing@anandcartons.in</span>
      </p>
      <p className="border-b border-[#1f3b5a]/8 pb-1 font-semibold">GSTR-1 for October</p>
      <p className="mt-1 min-h-[44px]">
        {BODY.slice(0, t)}
        {!sent && <span className="scr-blink ml-px inline-block h-2.5 w-px translate-y-0.5 bg-[#1f3b5a]" />}
      </p>
      <p className={`text-right font-bold text-[#3f8a2f] transition-opacity ${sent ? "opacity-100" : "opacity-0"}`}>Sent ✓</p>
    </Window>
  );
}

export function ScreenPeek({ kind }: { kind: ScreenKind }) {
  switch (kind) {
    case "sync":
      return <Sync />;
    case "terminal":
      return <Terminal />;
    case "doc":
      return <Doc />;
    case "sheet":
      return <Sheet />;
    case "trips":
      return <Trips />;
    case "email":
      return <Email />;
  }
}
