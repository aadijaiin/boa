"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CountUp } from "@/components/ui/count-up";
import { PixelDots, PixelSpinner, Skeleton } from "@/components/ui/loaders";
import { Reveal } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";
import { Tooltip } from "@/components/ui/tooltip";
import { useInView } from "@/components/ui/use-in-view";
import { AGENT_NAMES } from "../crew";
import { Sprite } from "../sprite";

// A simulated Amul freight case: 42 trips billed, only 36 backed by GPS and delivery receipts,
// plus detention billed past the contract cap.
const TRIPS = 42;
const PROVEN = 36;
const BILLED = 948200;
const GHOST_TRIPS = 135600;
const DETENTION_OVER = 23700;
const UNSUPPORTED = GHOST_TRIPS + DETENTION_OVER;

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

type Tone = "neutral" | "bad" | "warn" | "good";

const RECORDS: {
  source: string;
  from: string;
  value: string;
  chip: string;
  tone: Tone;
  agent: string;
  tip: string;
}[] = [
  {
    source: "Freight bill",
    from: "Patel Cold Chain · PCC/26/1189",
    value: `${TRIPS} trips · ${inr(BILLED)}`,
    chip: "Billed",
    tone: "neutral",
    agent: "boa.payables",
    tip: "Reefer freight for the first half of November",
  },
  {
    source: "GPS trips",
    from: "Telematics · reefer fleet",
    value: `${PROVEN} trips logged`,
    chip: "Mismatch",
    tone: "bad",
    agent: "boa.logistics",
    tip: "Only 36 trips show up in the trucks' GPS history",
  },
  {
    source: "Delivery receipts",
    from: "DMS · signed GRNs",
    value: `${PROVEN} deliveries`,
    chip: "Mismatch",
    tone: "bad",
    agent: "boa.data",
    tip: "Distributors signed for 36 deliveries, not 42",
  },
  {
    source: "Detention",
    from: "Bill line 43 · 47.5 hrs",
    value: `${inr(DETENTION_OVER)} over`,
    chip: "Over cap",
    tone: "warn",
    agent: "boa.contract",
    tip: "Annex B caps detention at 8 hours a trip",
  },
  {
    source: "Contract §9.3",
    from: "Transport agreement",
    value: "No GPS, no payment",
    chip: "Supports",
    tone: "good",
    agent: "boa.contract",
    tip: "“Trips are payable only against a GPS trip record and a signed delivery receipt.”",
  },
];

const TONE: Record<Tone, string> = {
  neutral: "bg-[#1f3b5a]/8 text-[#1f3b5a]",
  bad: "bg-[#fde8e8] text-[#c2383d]",
  warn: "bg-[#fdf3d8] text-[#a36a12]",
  good: "bg-[#e9f5dc] text-[#3f8a2f]",
};

const STEP_MS = 750;
const TOTAL_MS = RECORDS.length * STEP_MS + 450;

const LINE = {
  idle: "want me to check this bill?",
  running: "matching trips to GPS...",
  done: "6 ghost trips found!",
};

type Phase = keyof typeof LINE;

function Timeline({ show }: { show: boolean }) {
  const legend = [
    { color: "#7bbf38", label: `GPS-confirmed · ${PROVEN}`, tip: "A GPS trip and a signed receipt back each one" },
    { color: "#e5484d", label: `No trip record · ${TRIPS - PROVEN}`, tip: `Nothing shows these trucks moving (${inr(GHOST_TRIPS)})` },
    { color: "#f2b33d", label: `Detention over cap · ${inr(DETENTION_OVER)}`, tip: "Billed past Annex B's 8-hour cap" },
  ];
  return (
    <div>
      <div className="flex gap-[2px]" aria-label={`${TRIPS} billed trips`}>
        {Array.from({ length: TRIPS }, (_, t) => (
          <span
            key={t}
            className="h-5 flex-1 rounded-[2px] transition-colors duration-300"
            style={{
              backgroundColor: show ? (t < PROVEN ? "#7bbf38" : "#e5484d") : "#1f3b5a14",
              transitionDelay: show ? `${t * 20}ms` : "0ms",
            }}
          />
        ))}
      </div>
      <div className="relative mt-1.5 h-4 text-[11px] font-semibold text-[#1f3b5a]/50 tabular-nums">
        {[
          [0, "Trip 1"],
          [PROVEN, `${PROVEN}`],
          [TRIPS, `${TRIPS}`],
        ].map(([t, label]) => (
          <span
            key={label}
            className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full"
            style={{ left: `${((t as number) / TRIPS) * 100}%` }}
          >
            {label}
          </span>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {legend.map((l) => (
          <Tooltip key={l.label} label={l.tip} side="top">
            <span
              tabIndex={0}
              className="flex cursor-default items-center gap-1.5 rounded-lg bg-[#1f3b5a]/5 px-2 py-1 text-[12px] font-semibold text-[#1f3b5a]"
            >
              <span className="size-2.5 rounded-[2px]" style={{ backgroundColor: l.color }} />
              {l.label}
            </span>
          </Tooltip>
        ))}
      </div>
    </div>
  );
}

export function LiveAudit() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [step, setStep] = useState(-1);
  const [runs, setRuns] = useState(0);
  const timers = useRef<number[]>([]);
  const autoRan = useRef(false);
  const [cardRef, cardIn] = useInView<HTMLDivElement>({ threshold: 0.45 });

  const run = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setPhase("running");
    setStep(0);
    setRuns((n) => n + 1);
    RECORDS.forEach((_, i) => {
      timers.current.push(window.setTimeout(() => setStep(i + 1), (i + 1) * STEP_MS));
    });
    timers.current.push(window.setTimeout(() => setPhase("done"), TOTAL_MS));
  }, []);

  // Run once on its own the first time the card scrolls into view.
  useEffect(() => {
    if (!cardIn || autoRan.current) return;
    autoRan.current = true;
    const t = window.setTimeout(run, 500);
    return () => window.clearTimeout(t);
  }, [cardIn, run]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const running = phase === "running";
  const done = phase === "done";
  const checking = running ? RECORDS[Math.min(step, RECORDS.length - 1)] : null;

  return (
    <section id="live" className="scroll-mt-24 bg-[#eef7fc] py-24 sm:py-28">
      <div className="mx-auto grid max-w-[1040px] grid-cols-1 items-center gap-12 px-6 lg:grid-cols-[1fr_1.25fr]">
        <div>
          <SectionHeading eyebrow="Live audit" title="Watch one bill get checked" align="left">
            A transporter bills 42 reefer trips. The trucks&apos; GPS shows 36, and so do the signed delivery receipts. The
            Logistics Auditor lines up every record, finds what the contract supports, and shows its working.
          </SectionHeading>

          <Reveal delay={150} className="mt-8 flex items-end gap-3">
            <span className="crew-hop">
              <Sprite actorId="boa.logistics" size={48} working={running} />
            </span>
            <div
              key={phase}
              className="done-pop relative mb-6 rounded-lg border-2 border-[#1f3b5a] bg-white px-2.5 py-1.5 text-[13px] leading-none font-semibold text-[#1f3b5a] shadow-[0_2px_0_rgb(31_59_90/0.2)]"
            >
              {LINE[phase]}
              <span className="absolute top-full left-3 -mt-px size-2 -translate-y-1/2 rotate-45 border-r-2 border-b-2 border-[#1f3b5a] bg-white" />
            </div>
          </Reveal>
        </div>

        <Reveal delay={100}>
          <div
            ref={cardRef}
            className="rounded-[22px] border-4 border-white bg-[#fbfdff] shadow-[0_6px_0_rgb(31_59_90/0.12)] ring-1 ring-[#1f3b5a]/10"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b-2 border-[#1f3b5a]/6 px-5 py-4">
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold text-[#1f3b5a]">PCC/26/1189 · Patel Cold Chain</p>
                <p className="mt-0.5 flex h-4 items-center gap-2 text-[12px] font-semibold text-[#1f3b5a]/55">
                  {phase === "idle" && "Not checked yet"}
                  {running && checking && (
                    <>
                      <PixelDots className="text-[#2f7fb0]" />
                      <span className="truncate">{AGENT_NAMES[checking.agent]} is checking {checking.source.toLowerCase()}</span>
                    </>
                  )}
                  {done && (
                    <span className="flex items-center gap-1.5 text-[#3f8a2f]">
                      <span className="size-2 rounded-full bg-[#7bbf38]" />
                      Checked in {(TOTAL_MS / 1000).toFixed(1)}s
                    </span>
                  )}
                </p>
              </div>
              {done ? (
                <Tooltip label="Replays the same bill" side="bottom" align="end">
                  <button
                    type="button"
                    onClick={run}
                    className="flex shrink-0 items-center gap-2 rounded-xl bg-white px-4 py-2 text-[14px] font-semibold text-[#1f3b5a] shadow-[0_3px_0_rgb(31_59_90/0.14)] ring-1 ring-[#1f3b5a]/10 transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
                  >
                    <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M2.5 8a5.5 5.5 0 1 0 1.7-4M2.5 2.5v3h3" />
                    </svg>
                    Run again
                  </button>
                </Tooltip>
              ) : (
                <button
                  type="button"
                  onClick={run}
                  disabled={running}
                  className="flex shrink-0 items-center gap-2 rounded-xl bg-[#1f3b5a] px-4 py-2 text-[14px] font-semibold text-white shadow-[0_3px_0_rgb(0_0_0/0.18)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:cursor-wait disabled:hover:translate-y-0"
                >
                  {running ? <PixelSpinner size={12} /> : <span className="h-0 w-0 border-y-[5px] border-l-[8px] border-y-transparent border-l-current" />}
                  {running ? "Auditing" : "Run the audit"}
                </button>
              )}
            </div>

            {/* Progress */}
            <div className="h-1 bg-[#1f3b5a]/6">
              <div
                className="h-full bg-[#45b4ee] transition-[width] duration-500 ease-out"
                style={{ width: `${phase === "idle" ? 0 : (Math.min(step, RECORDS.length) / RECORDS.length) * 100}%` }}
              />
            </div>

            {/* Records */}
            <ul className="divide-y-2 divide-[#1f3b5a]/5 px-5">
              {RECORDS.map((r, i) => {
                const state = done || (running && i < step) ? "done" : running && i === step ? "checking" : running ? "queued" : "idle";
                return (
                  <li key={r.source} className="flex items-center gap-3 py-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#e7f4fb]">
                      <Sprite actorId={r.agent} size={24} working={state === "checking"} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <Tooltip label={r.tip} side="top" wide>
                        <span tabIndex={0} className="cursor-help text-[14px] font-semibold text-[#1f3b5a] underline decoration-[#1f3b5a]/25 decoration-dotted underline-offset-4">
                          {r.source}
                        </span>
                      </Tooltip>
                      <p className="truncate text-[12px] text-[#2c4560]/60">{r.from}</p>
                    </div>
                    <div className="flex w-[124px] shrink-0 flex-col items-end gap-1.5 sm:w-[210px] sm:flex-row sm:items-center sm:justify-end">
                      {state === "done" ? (
                        <>
                          <span key={`v${runs}`} className="el-enter truncate text-right text-[13px] font-semibold text-[#1f3b5a]">
                            {r.value}
                          </span>
                          <span key={`c${runs}`} className={`done-pop shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-bold ${TONE[r.tone]}`}>
                            {r.chip}
                          </span>
                        </>
                      ) : state === "checking" ? (
                        <span className="flex items-center gap-2 text-[12px] font-semibold text-[#2f7fb0]">
                          <PixelSpinner size={12} />
                          Checking
                        </span>
                      ) : (
                        <>
                          <Skeleton still={state === "idle"} className="h-3 w-24" />
                          <Skeleton still={state === "idle"} className="h-4 w-14" />
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Finding */}
            <div className="border-t-2 border-[#1f3b5a]/6 px-5 py-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[12px] font-semibold tracking-[0.06em] text-[#1f3b5a]/50 uppercase">Finding</p>
                  {done ? (
                    <p key={`f${runs}`} className="el-enter mt-1 flex items-center gap-2 text-[18px] font-semibold tracking-[-0.02em] text-[#1f3b5a]">
                      {inr(UNSUPPORTED)} is not supported
                      <Tooltip
                        side="top"
                        align="end"
                        wide
                        label={`6 trips have no GPS record or delivery receipt (${inr(GHOST_TRIPS)}), and detention was billed past the 8-hour cap in Annex B (${inr(DETENTION_OVER)}).`}
                      >
                        <button
                          type="button"
                          aria-label="How was this worked out?"
                          className="rounded-md bg-[#fdf3d8] px-1.5 py-0.5 text-[11px] font-bold text-[#a36a12] transition-colors hover:bg-[#fbe9b8]"
                        >
                          How?
                        </button>
                      </Tooltip>
                    </p>
                  ) : (
                    <Skeleton still={!running} className="mt-2 h-5 w-52" />
                  )}
                </div>
                <div className="text-right">
                  <p className="text-[12px] font-semibold tracking-[0.06em] text-[#1f3b5a]/50 uppercase">To short-pay</p>
                  {done ? (
                    <p key={`a${runs}`} className="mt-1 text-[26px] leading-none font-semibold tracking-[-0.03em] text-[#c2383d]">
                      <CountUp to={UNSUPPORTED} prefix="₹" locale="en-IN" play duration={900} />
                    </p>
                  ) : (
                    <Skeleton still={!running} className="mt-2 ml-auto h-6 w-24" />
                  )}
                </div>
              </div>
              <div className="mt-5">
                <Timeline show={done} />
              </div>
              {done && (
                <a
                  href="#control"
                  className="el-enter group mt-5 flex items-center justify-between rounded-xl bg-[#e7f4fb] px-4 py-3 text-[14px] font-semibold text-[#1f3b5a] transition-colors hover:bg-[#d8eef9]"
                >
                  The Controls Lead is asking for your OK
                  <span className="transition-transform group-hover:translate-x-1" aria-hidden>
                    →
                  </span>
                </a>
              )}
            </div>
          </div>
          <p className="mt-3 text-center text-[12px] text-[#1f3b5a]/45">
            Simulated demo. Not affiliated with Amul / GCMMF; every record is made up.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
