"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { PixelDots, PixelSpinner } from "@/components/ui/loaders";
import { Reveal } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";
import { Tooltip } from "@/components/ui/tooltip";
import { AGENT_NAMES } from "../crew";
import { Sprite } from "../sprite";

type Entry = { time: string; actor: string; action: string; hash: string; prev: string; fresh?: boolean };

// Small FNV-1a hash, so each entry's hash depends on the one before it.
function chain(prev: string, text: string) {
  let h = 0x811c9dc5;
  for (const c of prev + text) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, "0");
}

function clock(seconds: number) {
  const s = 9 * 3600 + 40 * 60 + seconds;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

const SEED: [number, string, string][] = [
  [11, "boa.data", "Gathered 3 of 3 sources for PCC/26/1189"],
  [14, "boa.logistics", "Found ₹1,59,300 of ₹9,48,200 not supported"],
  [19, "boa.controls", "Checked the rulebook. A short-pay needs your OK"],
];

function build(rows: [number, string, string][], from: Entry[] = []) {
  const out = [...from];
  for (const [t, actor, action] of rows) {
    const prev = out.at(-1)?.hash ?? "00000000";
    out.push({ time: clock(t), actor, action, prev, hash: chain(prev, action), fresh: from.length > 0 });
  }
  return out;
}

const INITIAL = build(SEED);

const CLAUSES = [
  { id: "§9.3", text: "Trips are payable only against a GPS trip record and a signed delivery receipt." },
  { id: "Annex B", text: "Detention is billed at ₹600 an hour, capped at 8 hours per trip." },
];

type Status = "pending" | "approving" | "approved" | "revising" | "reworking" | "declined";

function CopyHash({ hash }: { hash: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Tooltip label={copied ? "Copied!" : "Copy hash"} side="left">
      <button
        type="button"
        aria-label={`Copy hash ${hash}`}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(hash);
          } catch {
            // Clipboard can be blocked; the tooltip still confirms the click.
          }
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1400);
        }}
        className="rounded-md px-1.5 py-0.5 font-mono text-[11px] text-[#1f3b5a]/50 transition-colors hover:bg-[#1f3b5a]/8 hover:text-[#1f3b5a]"
      >
        {copied ? "✓ copied" : `#${hash.slice(0, 6)}`}
      </button>
    </Tooltip>
  );
}

export function Control() {
  const [status, setStatus] = useState<Status>("pending");
  const [log, setLog] = useState<Entry[]>(INITIAL);
  const [note, setNote] = useState("");
  const [revised, setRevised] = useState(false);
  const [noteError, setNoteError] = useState(0);
  const timers = useRef<number[]>([]);
  const list = useRef<HTMLOListElement>(null);
  const tick = useRef(SEED.at(-1)![0]);

  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
  const append = (actor: string, action: string) => {
    tick.current += 2 + Math.floor(Math.random() * 4);
    const t = tick.current;
    setLog((l) => build([[t, actor, action]], l));
  };

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  // Keep the newest entry in view, scrolling only the log itself.
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [log.length]);

  const approve = () => {
    setStatus("approving");
    later(900, () => {
      setStatus("approved");
      append("you", "Approved the ₹1,59,300 short-pay");
    });
    later(1900, () => append("boa.payables", "Scheduled ₹7,88,900 to Patel Cold Chain"));
    later(2800, () => append("boa.liaison", "Sent the GPS evidence to Patel Cold Chain"));
    later(3900, () => append("boa.controls", "Saved a precedent: no GPS trip, no payment"));
  };

  const decline = () => {
    setStatus("declined");
    append("you", "Rejected the short-pay. Paying as billed");
  };

  const sendNote = (e: FormEvent) => {
    e.preventDefault();
    if (!note.trim()) {
      setNoteError((n) => n + 1);
      return;
    }
    setStatus("reworking");
    append("you", `Said “yes, but”: ${note.trim()}`);
    later(1600, () => {
      append("boa.controls", "Reworked the plan with your note");
      setRevised(true);
      setNote("");
      setStatus("pending");
    });
  };

  const reset = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    tick.current = SEED.at(-1)![0];
    setLog(INITIAL);
    setStatus("pending");
    setRevised(false);
    setNote("");
  };

  const busy = status === "approving" || status === "reworking";

  return (
    <section id="control" className="scroll-mt-24 bg-[#f5f0e1] py-24 sm:py-28">
      <div className="mx-auto max-w-[1040px] px-6">
        <SectionHeading eyebrow="You make the calls" title="Anything that matters waits for your OK">
          Agents can’t approve, and can’t act above limits. You approve, reject or say “yes, but…”. Try it, and watch
          every step land in the audit trail.
        </SectionHeading>

        <div className="mt-14 grid grid-cols-1 gap-4 lg:grid-cols-[1.1fr_1fr]">
          {/* Approval request */}
          <Reveal>
            <div className={`relative h-full rounded-[22px] border-4 border-white bg-white p-6 shadow-[0_6px_0_rgb(31_59_90/0.12)] ring-1 ring-[#1f3b5a]/10 ${status === "approved" ? "pb-24" : ""}`}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex size-11 items-center justify-center rounded-xl bg-[#e7f4fb]">
                    <Sprite actorId="boa.controls" size={30} working={status === "reworking"} />
                  </span>
                  <div>
                    <p className="text-[14px] font-semibold text-[#1f3b5a]">Controls Lead</p>
                    <p className="text-[12px] text-[#2c4560]/60">
                      {status === "approved" ? "approved by you" : status === "declined" ? "rejected by you" : "needs your OK"}
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold tracking-[0.04em] uppercase ${
                    status === "approved"
                      ? "bg-[#e9f5dc] text-[#3f8a2f]"
                      : status === "declined"
                        ? "bg-[#1f3b5a]/8 text-[#1f3b5a]/60"
                        : "bg-[#fdf3d8] text-[#a36a12]"
                  }`}
                >
                  {status === "approved" ? "Approved" : status === "declined" ? "Rejected" : revised ? "Revised" : "Needs you"}
                </span>
              </div>

              <div className={`mt-5 transition-opacity duration-300 ${status === "declined" ? "opacity-45" : ""}`}>
                <p className="text-[22px] leading-tight font-semibold tracking-[-0.02em] text-[#1f3b5a]">
                  Short-pay transporter <span className="text-[#c2383d]">₹1,59,300</span>
                </p>
                <p className="mt-2 text-[14px] leading-relaxed text-[#2c4560]/85">
                  Patel Cold Chain Logistics billed 42 trips on PCC/26/1189. Only 36 have a GPS trip and a signed
                  receipt, and detention ran past the contract cap. Pay ₹7,88,900 now and hold the rest.
                  {revised && <span className="font-semibold text-[#1f3b5a]"> Updated with your note.</span>}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  <span className="text-[12px] font-semibold text-[#1f3b5a]/50">Cites</span>
                  {CLAUSES.map((c) => (
                    <Tooltip key={c.id} label={c.text} wide>
                      <span
                        tabIndex={0}
                        className="cursor-help rounded-md bg-[#e7f4fb] px-1.5 py-0.5 text-[12px] font-bold text-[#2f7fb0] transition-colors hover:bg-[#d8eef9]"
                      >
                        {c.id}
                      </span>
                    </Tooltip>
                  ))}
                  <Tooltip label="The gateway checked both clauses exist in the signed agreement" align="end" wide>
                    <span tabIndex={0} className="flex cursor-help items-center gap-1 text-[12px] font-semibold text-[#3f8a2f]">
                      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M3 8.5l3 3 7-7" />
                      </svg>
                      verified
                    </span>
                  </Tooltip>
                </div>
              </div>

              <div className="mt-6 min-h-[52px]">
                {(status === "pending" || status === "approving") && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={approve}
                      disabled={busy}
                      className="flex min-w-[118px] items-center justify-center gap-2 rounded-xl bg-[#1f3b5a] px-5 py-3 text-[15px] font-semibold text-white shadow-[0_4px_0_rgb(0_0_0/0.18)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:cursor-wait disabled:hover:translate-y-0"
                    >
                      {status === "approving" ? <PixelSpinner size={13} /> : null}
                      {status === "approving" ? "Approving" : "Approve"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatus("revising")}
                      disabled={busy}
                      className="rounded-xl bg-white px-5 py-3 text-[15px] font-semibold text-[#1f3b5a] shadow-[0_4px_0_rgb(31_59_90/0.14)] ring-1 ring-[#1f3b5a]/10 transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-50"
                    >
                      Yes, but…
                    </button>
                    <button
                      type="button"
                      onClick={decline}
                      disabled={busy}
                      className="rounded-xl px-4 py-3 text-[15px] font-semibold text-[#1f3b5a]/60 transition-colors hover:bg-[#1f3b5a]/5 hover:text-[#1f3b5a] disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                )}

                {(status === "revising" || status === "reworking") && (
                  <form onSubmit={sendNote} className="el-enter flex gap-2">
                    <input
                      key={noteError}
                      autoFocus
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      disabled={status === "reworking"}
                      placeholder="Pay detention this once, hold the trips"
                      aria-label="Your note to the Controls Lead"
                      className={`min-w-0 flex-1 rounded-xl border-2 bg-[#fbf8ef] px-4 py-2.5 text-[15px] text-[#1f3b5a] outline-none placeholder:text-[#1f3b5a]/35 focus:border-[#45b4ee] ${
                        noteError ? "px-shake border-[#e5484d]/60" : "border-[#1f3b5a]/10"
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={status === "reworking"}
                      className="flex min-w-[92px] items-center justify-center gap-2 rounded-xl bg-[#1f3b5a] px-4 text-[15px] font-semibold text-white shadow-[0_4px_0_rgb(0_0_0/0.18)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:cursor-wait"
                    >
                      {status === "reworking" ? <PixelDots /> : "Send"}
                    </button>
                    {status === "revising" && (
                      <Tooltip label="Back to the request">
                        <button
                          type="button"
                          onClick={() => setStatus("pending")}
                          aria-label="Cancel"
                          className="flex h-full items-center rounded-xl px-3 text-[18px] text-[#1f3b5a]/50 hover:bg-[#1f3b5a]/5 hover:text-[#1f3b5a]"
                        >
                          ×
                        </button>
                      </Tooltip>
                    )}
                  </form>
                )}

                {(status === "approved" || status === "declined") && (
                  <div className="flex items-center justify-between gap-3">
                    <p className="el-enter text-[14px] font-semibold text-[#1f3b5a]/70">
                      {status === "approved" ? "Approved by you. The Payables Matcher takes it from here." : "Rejected. The bill will be paid as billed."}
                    </p>
                    <button
                      type="button"
                      onClick={reset}
                      className="shrink-0 rounded-lg px-3 py-1.5 text-[13px] font-semibold text-[#2f7fb0] transition-colors hover:bg-[#e7f4fb]"
                    >
                      {status === "declined" ? "Undo" : "Reset demo"}
                    </button>
                  </div>
                )}
              </div>

              {status === "approved" && (
                <span className="stamp-in pointer-events-none absolute right-7 bottom-7 rounded-lg border-[3px] border-[#3f8a2f] px-3 py-1 text-[18px] font-bold tracking-[0.12em] text-[#3f8a2f] opacity-90">
                  APPROVED
                </span>
              )}
            </div>
          </Reveal>

          {/* Audit trail */}
          <Reveal delay={120}>
            <div className="flex h-full flex-col rounded-[22px] border-4 border-white bg-[#fbfdff] shadow-[0_6px_0_rgb(31_59_90/0.12)] ring-1 ring-[#1f3b5a]/10">
              <div className="flex items-center justify-between border-b-2 border-[#1f3b5a]/6 px-5 py-4">
                <div>
                  <p className="text-[15px] font-semibold text-[#1f3b5a]">Audit trail</p>
                  <p className="text-[12px] text-[#2c4560]/60">Tamper-proof. Each entry is sealed to the one before it.</p>
                </div>
                <Tooltip label="Every hash matches the entry before it" side="bottom" align="end">
                  <span tabIndex={0} className="flex cursor-help items-center gap-1.5 rounded-full bg-[#e9f5dc] px-2.5 py-1 text-[11px] font-bold text-[#3f8a2f]">
                    <span className="live-ping size-1.5 rounded-full bg-[#7bbf38]" />
                    Chain intact
                  </span>
                </Tooltip>
              </div>
              <ol ref={list} className="max-h-[340px] flex-1 overflow-y-auto px-3 py-2">
                {log.map((e, i) => (
                  <li key={e.hash + i} className={`flex items-start gap-3 rounded-xl px-2 py-2.5 ${e.fresh ? "el-enter" : ""}`}>
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#e7f4fb]">
                      <Sprite actorId={e.actor} size={22} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] leading-snug text-[#1f3b5a]">
                        <span className="font-semibold">{AGENT_NAMES[e.actor]}</span>{" "}
                        <span className="text-[#2c4560]/85">{e.action.charAt(0).toLowerCase() + e.action.slice(1)}</span>
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#1f3b5a]/40 tabular-nums">
                        {e.time} · prev #{e.prev.slice(0, 6)}
                      </p>
                    </div>
                    <CopyHash hash={e.hash} />
                  </li>
                ))}
              </ol>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
