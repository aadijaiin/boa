"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { AGENTS, AGENT_NAMES, APP_URL, DEMO_URL, LINES, ONBOARD_URL } from "../landing/crew";
import { Reveal } from "../ui/reveal";
import { smoothScrollTo, useSmoothAnchors } from "../ui/smooth-scroll";
import { useInView } from "../ui/use-in-view";
import { AsciiOffice, FIG } from "./ascii-office";
import { Bar, Box, Btn, C, CountUp, Cursor, FIGLET_BOA, Scramble, Shimmer, Spinner, Tip, Typewriter } from "./ascii-ui";

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

// ---------- boot sequence ----------

const BOOT = [
  ["boa bios v1.0.0 · (c) 2026", ""],
  ["checking memory", "640K ok"],
  ["mounting /ledgers", "[ OK ]"],
  ["loading agents (9)", "[ OK ]"],
  ["syncing data sources", "[ OK ]"],
  ["unlocking the office", "[ OK ]"],
];

function Boot() {
  const [n, setN] = useState(0);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem("boa-ascii-boot") === "1";
      sessionStorage.setItem("boa-ascii-boot", "1");
    } catch {
      // Storage can be blocked; just play the boot.
    }
    if (seen || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      const t = window.setTimeout(() => setGone(true), 0);
      return () => window.clearTimeout(t);
    }
    let i = 0;
    const id = window.setInterval(() => {
      i++;
      setN(i);
      if (i > BOOT.length + 2) {
        window.clearInterval(id);
        setGone(true);
      }
    }, 190);
    const skip = () => setGone(true);
    window.addEventListener("keydown", skip);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("keydown", skip);
    };
  }, []);

  if (gone) return null;
  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center p-6" style={{ background: C.bg }} onClick={() => setGone(true)}>
      <div className="w-full max-w-[52ch] text-[13px] leading-relaxed">
        {BOOT.slice(0, n).map(([a, b], i) => (
          <div key={a} className="flex">
            <span style={{ color: i === 0 ? C.green : C.fg }}>{a}</span>
            {b && (
              <>
                <span className="mx-[1ch] flex-1 overflow-hidden whitespace-nowrap" style={{ color: C.faint }}>
                  {".".repeat(60)}
                </span>
                <span style={{ color: C.green }}>{b}</span>
              </>
            )}
          </div>
        ))}
        {n <= BOOT.length && (
          <div style={{ color: C.green }}>
            <Spinner /> <Cursor />
          </div>
        )}
        <div className="mt-4" style={{ color: C.faint }}>
          press any key to skip
        </div>
      </div>
    </div>
  );
}

// ---------- shared bits ----------

function Heading({ n, id, title, children }: { n: string; id: string; title: string; children?: ReactNode }) {
  return (
    <Reveal className="max-w-[72ch]">
      <div className="text-[13px]" style={{ color: C.dim }}>
        {"// "}
        {n} · {id}
      </div>
      <h2 className="glow mt-2 text-[26px] leading-tight font-semibold sm:text-[36px]" style={{ color: C.white }}>
        <Scramble text={title} />
      </h2>
      {children && (
        <p className="mt-3 text-[14px] leading-[1.8]" style={{ color: C.fg }}>
          {children}
        </p>
      )}
    </Reveal>
  );
}

function Figure({ id, wave = false, className = "" }: { id: string; wave?: boolean; className?: string }) {
  const f = FIG[id] ?? FIG.you;
  const [t, setT] = useState(0);
  useEffect(() => {
    const iv = window.setInterval(() => setT((v) => v + 1), 260);
    return () => window.clearInterval(iv);
  }, []);
  const blink = t % 14 === 0;
  return (
    <pre aria-hidden className={`m-0 leading-[1.05] ${className}`}>
      <span style={{ color: f.color }}>{f.hat}</span>
      {"\n"}
      <span style={{ color: "#e8c39e" }}>{blink ? "(-)" : "(o)"}</span>
      {"\n"}
      <span style={{ color: f.color }}>{wave ? (t % 2 ? "\\|/" : "-|-") : "/|\\"}</span>
      {"\n"}
      <span style={{ color: C.dim }}>/ \</span>
    </pre>
  );
}

/** A dashed arrow whose head travels along it. */
function Flow({ width = 6 }: { width?: number }) {
  const [p, setP] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setP((v) => (v + 1) % width), 140);
    return () => window.clearInterval(id);
  }, [width]);
  return (
    <span aria-hidden style={{ color: C.dim }}>
      {Array.from({ length: width }, (_, i) => (i === p ? <span key={i} style={{ color: C.green }}>●</span> : "─"))}
      <span style={{ color: C.green }}>▶</span>
    </span>
  );
}

// ---------- hero ----------

function Hero() {
  const [feed, setFeed] = useState<{ n: number; time: string; who: string; text: string }[]>([]);
  const n = useRef(0);
  return (
    <section id="top" className="flex h-dvh min-h-[600px] flex-col">
      <header className="flex items-center justify-between gap-4 px-4 py-3 text-[13px] sm:px-6" style={{ borderBottom: `1px dashed ${C.faint}` }}>
        <span>
          <span style={{ color: C.green }}>boa@hq</span>
          <span style={{ color: C.dim }}>:</span>
          <span style={{ color: C.blue }}>~</span>
          <span style={{ color: C.dim }}>$</span> <Cursor />
        </span>
        <nav className="flex items-center gap-[1ch]">
          <Link href="/" className="ascii-btn hidden px-[1ch] sm:inline">
            pixel version
          </Link>
          <Link href="/about" className="ascii-btn hidden px-[1ch] sm:inline">
            about
          </Link>
          <Btn href={ONBOARD_URL} primary>
            onboard →
          </Btn>
        </nav>
      </header>

      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 px-4 py-5 sm:px-6">
        <pre aria-label="boa" className="glow m-0 text-[13px] leading-[1.1] sm:text-[16px]" style={{ color: C.green }}>
          {FIGLET_BOA.join("\n")}
        </pre>
        <div className="max-w-[64ch] flex-1 text-[14px] leading-relaxed">
          <div style={{ color: C.white }} className="text-[16px] sm:text-[18px]">
            <span style={{ color: C.green }}>&gt; </span>
            <Typewriter text="an autonomous finance team for any company." cps={34} />
          </div>
          <p className="mt-1" style={{ color: C.dim }}>
            agents read your records, interview you briefly and hire themselves into the seats you need.
          </p>
          <div className="mt-3 flex flex-wrap gap-[2ch]">
            <Btn href={DEMO_URL} primary>
              ▶ watch the agents work
            </Btn>
            <Btn href={ONBOARD_URL}>onboard a company</Btn>
          </div>
        </div>
      </div>

      <div className="relative min-h-[45vh] flex-1" style={{ borderTop: `1px dashed ${C.faint}` }}>
        <AsciiOffice onFeed={(l) => setFeed((f) => [{ n: ++n.current, ...l }, ...f].slice(0, 4))} />
        <div className="pointer-events-none absolute right-3 bottom-3 z-20 hidden w-[44ch] border border-dashed px-[1ch] py-[0.3lh] text-[11px] leading-[1.5] xl:block" style={{ background: C.bg, borderColor: C.dim }}>
          <div style={{ color: C.dim }}>$ tail -f office.log</div>
          {feed.length === 0 && <Shimmer width={40} />}
          {feed.map((f, i) => (
            <div key={f.n} className={`truncate ${i === 0 ? "ascii-pop" : ""}`} style={{ opacity: 1 - i * 0.22 }}>
              <span style={{ color: C.dim }}>{f.time}</span> <span style={{ color: FIG[f.who]?.color ?? C.fg }}>{(AGENT_NAMES[f.who] ?? f.who).toLowerCase()}</span>{" "}
              {f.text}
            </div>
          ))}
        </div>
        <a href="#sources" className="ascii-btn absolute bottom-3 left-1/2 z-20 -translate-x-1/2 px-[1ch] text-[13px]" style={{ background: C.bg }}>
          [ scroll <span className="ascii-blink">↓</span> ]
        </a>
      </div>
    </section>
  );
}

// ---------- sticky prompt nav ----------

const NAV = [
  ["how", "how"],
  ["audit", "audit"],
  ["agents", "agents"],
  ["ask", "ask"],
  ["demos", "demos"],
  ["faq", "faq"],
];

function PromptNav() {
  const [shown, setShown] = useState(false);
  const [pct, setPct] = useState(0);
  const [active, setActive] = useState("");

  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        setShown(window.scrollY > window.innerHeight * 0.75);
        setPct(max > 0 ? window.scrollY / max : 0);
      });
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id)), { rootMargin: "-40% 0px -55% 0px" });
    NAV.forEach(([id]) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => {
      window.removeEventListener("scroll", on);
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  return (
    <div
      inert={!shown}
      className={`fixed inset-x-0 top-0 z-[900] text-[13px] transition-transform duration-200 ${shown ? "translate-y-0" : "-translate-y-full"}`}
      style={{ background: "rgb(11 13 10 / 0.92)", borderBottom: `1px dashed ${C.faint}`, backdropFilter: "blur(6px)" }}
    >
      <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-4 px-4 py-2 sm:px-6">
        <a href="#top" className="shrink-0">
          <span style={{ color: C.green }}>boa@hq</span>
          <span style={{ color: C.dim }}>:</span>
          <span style={{ color: C.blue }}>~/{active || "."}</span>
          <span style={{ color: C.dim }}>$</span>
        </a>
        <nav className="hidden gap-[1ch] md:flex">
          {NAV.map(([id, label]) => (
            <a key={id} href={`#${id}`} className={`ascii-btn px-[1ch] ${active === id ? "ascii-btn-primary" : ""}`}>
              {label}
            </a>
          ))}
        </nav>
        <span className="hidden shrink-0 sm:inline" style={{ color: C.dim }}>
          <Bar value={pct} width={10} /> {String(Math.round(pct * 100)).padStart(3)}%
        </span>
      </div>
    </div>
  );
}

// ---------- sections ----------

const SOURCES = ["spreadsheets/", "pdf-invoices/", "databases/", "sap-s4hana/", "gst-portal/", "cluster-logs/", "yotta·e2e·aws/", "dms-sales/", "telematics/", "chilling-lab/", "nvidia-nim/"];

function Sources() {
  return (
    <section id="sources" className="scroll-mt-16 py-12 text-[14px]" style={{ borderBottom: `1px dashed ${C.faint}` }}>
      <div className="mx-auto max-w-[1100px] px-4 sm:px-6" style={{ color: C.dim }}>
        $ ls ~/sources <span style={{ color: C.faint }}># reads the records your company already keeps</span>
      </div>
      <div className="ascii-marquee-wrap mt-4 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
        <div className="ascii-marquee flex w-max gap-[4ch]">
          {[...SOURCES, ...SOURCES].map((s, i) => (
            <span key={i} aria-hidden={i >= SOURCES.length || undefined} className="whitespace-nowrap">
              <span style={{ color: C.green }}>●</span> <span style={{ color: C.blue }}>{s}</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

const STATS = [
  { to: 9, suf: "", label: "seats agents hire themselves into", tip: "payables, gst & tds, contracts, compute, freight..." },
  { to: 4, suf: "", label: "steps to onboard a company", tip: "company → records → interview → team" },
  { to: 0, suf: "", label: "actions above the limits you set", tip: "the gateway enforces limits in code" },
  { to: 100, suf: "%", label: "findings shipped with evidence", tip: "which sources disagreed, and why" },
];

function Stats() {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.4 });
  return (
    <section className="mx-auto max-w-[1100px] px-4 py-16 sm:px-6">
      <div ref={ref} className="grid grid-cols-2 gap-[2ch] text-[14px] lg:grid-cols-4">
        {STATS.map((s, i) => (
          <Reveal key={s.label} delay={i * 80}>
            <Box title={<span style={{ color: C.dim }}>stat_{i}</span>}>
              <div className="flex items-start justify-between gap-2">
                <span className="glow text-[36px] leading-none" style={{ color: C.green }}>
                  <CountUp to={s.to} play={inView} />
                  {s.suf}
                </span>
                <Tip label={s.tip} align="end">
                  <button type="button" className="ascii-btn px-[0.5ch]" aria-label={`more about ${s.label}`}>
                    ?
                  </button>
                </Tip>
              </div>
              <div className="mt-2" style={{ color: C.fg }}>
                {s.label}
              </div>
            </Box>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

const STEPS = [
  ["you", "tell us who you are", "name, company, one line about what you do. add a website and boa reads it."],
  ["boa.data", "hand over records", "files, sheets or a database, in whatever shape. the data steward reads them all."],
  ["boa.controls", "a short interview", "a few questions build a map of who you pay, who pays you and who approves what."],
  ["boa.contract", "the team hires itself", "agents take the seats you need and start reconciling, disputing and recovering."],
];

function How() {
  return (
    <section id="how" className="mx-auto max-w-[1100px] scroll-mt-16 px-4 py-20 sm:px-6">
      <Heading n="01" id="how-it-works" title="tell us who you are. we'll figure out the rest.">
        onboarding takes four steps. agents read your records, interview you briefly and hire themselves into the seats
        you need.
      </Heading>
      <ol className="mt-10 grid gap-[2ch] text-[14px] md:grid-cols-4">
        {STEPS.map(([who, title, body], i) => (
          <Reveal as="li" key={title} delay={120 + i * 120} className="relative">
            <Box title={<span style={{ color: C.green }}>[{String(i + 1).padStart(2, "0")}]</span>} className="h-full">
              <Figure id={who} className="text-[14px]" />
              <div className="mt-3" style={{ color: C.white }}>
                {title}
              </div>
              <div className="mt-1 leading-relaxed" style={{ color: C.dim }}>
                {body}
              </div>
            </Box>
            {i < STEPS.length - 1 && (
              <span className="absolute top-[3lh] -right-[2ch] z-10 hidden md:block">
                <Flow width={1} />
              </span>
            )}
          </Reveal>
        ))}
      </ol>
    </section>
  );
}

// A +-----+------ rule whose joint lines up with the table's 28ch first column.
function Divider() {
  return (
    <div aria-hidden className="grid grid-cols-[28ch_1fr] overflow-hidden whitespace-nowrap max-sm:hidden" style={{ color: C.dim }}>
      <span>+{"-".repeat(27)}</span>
      <span className="overflow-hidden">+{"-".repeat(200)}</span>
    </div>
  );
}

const PRINCIPLES = [
  ["learns your company", "hand over files, sheets or a database. a short interview fills the gaps and builds a knowledge graph."],
  ["explains every call", "each finding shows which sources disagree, which one it trusted and why, and the clause behind it."],
  ["asks before it acts", "agents can't approve or act above limits. you approve, reject or say \"yes, but...\"."],
  ["gets better on its own", "corrections become precedents, precedents become rules you approve."],
];

function Principles() {
  return (
    <section id="why" className="mx-auto max-w-[1100px] scroll-mt-16 px-4 pb-20 sm:px-6">
      <Heading n="02" id="why-boa" title="a finance team you can trust with the books" />
      <Reveal delay={100} className="mt-8 text-[14px]">
        <Divider />
        {PRINCIPLES.map(([a, b]) => (
          <div key={a} className="group grid grid-cols-[28ch_1fr] transition-colors hover:bg-[#7bdc65] hover:text-[#0b0d0a] max-sm:grid-cols-1">
            <span className="py-1">
              <span className="text-[#5d6b57] group-hover:text-inherit">| </span>
              <span className="glow">{a}</span>
            </span>
            <span className="py-1">
              <span className="text-[#5d6b57] group-hover:text-inherit max-sm:hidden">| </span>
              {b}
            </span>
          </div>
        ))}
        <Divider />
      </Reveal>
    </section>
  );
}

const AUDIT = [
  { label: "freight bill", from: "patel-cold-chain/PCC-26-1189", value: `42 trips · ${inr(948200)}`, ok: "OK", who: "boa.payables" },
  { label: "gps trips", from: "telematics/reefer-fleet", value: "36 trips logged", ok: "FAIL", who: "boa.logistics" },
  { label: "delivery receipts", from: "dms/signed-grns", value: "36 deliveries", ok: "FAIL", who: "boa.data" },
  { label: "detention", from: "bill-line-43 · 47.5 hrs", value: `${inr(23700)} over cap`, ok: "WARN", who: "boa.contract" },
  { label: "contract §9.3", from: "transport-agreement", value: "no gps, no payment", ok: "OK", who: "boa.contract" },
];

function Audit() {
  const [step, setStep] = useState(-1);
  const [runs, setRuns] = useState(0);
  const timers = useRef<number[]>([]);
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.4 });
  const started = useRef(false);

  const run = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setRuns((r) => r + 1);
    setStep(0);
    AUDIT.forEach((_, i) => timers.current.push(window.setTimeout(() => setStep(i + 1), (i + 1) * 800)));
    timers.current.push(window.setTimeout(() => setStep(AUDIT.length + 1), AUDIT.length * 800 + 500));
  };

  useEffect(() => {
    if (!inView || started.current) return;
    started.current = true;
    const t = window.setTimeout(run, 400);
    return () => window.clearTimeout(t);
  }, [inView]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const done = step > AUDIT.length;
  const color = (ok: string) => (ok === "OK" ? C.green : ok === "FAIL" ? C.red : C.amber);

  return (
    <section id="audit" className="mx-auto max-w-[1100px] scroll-mt-16 px-4 py-20 sm:px-6">
      <Heading n="03" id="live-audit" title="watch one bill get checked">
        a transporter bills 42 reefer trips. gps shows 36, and so do the signed receipts. the logistics auditor lines up
        every record and shows its working.
      </Heading>
      <Reveal delay={100} className="mt-10">
        <div ref={ref}>
          <Box title={<span>~/audit <span style={{ color: C.dim }}>— amul (simulated)</span></span>} double color={C.green}>
            <div className="overflow-x-auto text-[13px] leading-[1.9] sm:text-[14px]">
              <div className="min-w-[64ch]">
                <div>
                  <span style={{ color: C.green }}>$</span> boa audit PCC/26/1189 --company amul --explain
                </div>
                {AUDIT.map((r, i) => {
                  const state = step < 0 ? "idle" : i < step ? "done" : i === step ? "run" : "queued";
                  return (
                    <div key={`${r.label}${runs}`} className="flex gap-[2ch]">
                      <span className="w-[6ch] shrink-0">
                        {state === "done" ? (
                          <span className="ascii-pop inline-block" style={{ color: color(r.ok) }}>
                            [{r.ok.padStart(4)}]
                          </span>
                        ) : state === "run" ? (
                          <span style={{ color: C.cyan }}>
                            [ <Spinner /> ]
                          </span>
                        ) : (
                          <span style={{ color: C.faint }}>[ .. ]</span>
                        )}
                      </span>
                      <span className="w-[18ch] shrink-0">{r.label}</span>
                      <span className="w-[30ch] shrink-0 truncate" style={{ color: C.dim }}>
                        {r.from}
                      </span>
                      {state === "done" ? (
                        <span style={{ color: color(r.ok) === C.green ? C.fg : color(r.ok) }}>{r.value}</span>
                      ) : state === "run" ? (
                        <span style={{ color: C.cyan }}>{AGENT_NAMES[r.who].toLowerCase()} is checking...</span>
                      ) : (
                        <Shimmer width={20} />
                      )}
                    </div>
                  );
                })}
                <div className="mt-3" style={{ color: C.dim }}>
                  trips{" "}
                  {Array.from({ length: 42 }, (_, i) => (
                    <span key={i} style={{ color: !done ? C.faint : i < 36 ? C.green : C.red }}>
                      {!done ? "░" : i < 36 ? "█" : "▓"}
                    </span>
                  ))}{" "}
                  <span style={{ color: done ? C.fg : C.faint }}>{done ? "36/42 backed" : "..."}</span>
                </div>
                <div className="mt-3">
                  {done ? (
                    <div className="ascii-pop">
                      <span style={{ color: C.bg, background: C.red }} className="px-[1ch]">
                        RESULT
                      </span>{" "}
                      <span className="glow" style={{ color: C.red }}>
                        {inr(159300)} of {inr(948200)} is not supported
                      </span>
                      <div style={{ color: C.dim }}>
                        → 6 trips with no gps or receipt ({inr(135600)}) + detention past the annex b cap ({inr(23700)})
                      </div>
                      <div style={{ color: C.dim }}>
                        → controls lead is asking for your OK. <a href="#approve" className="ascii-btn px-[0.5ch]">jump ↓</a>
                      </div>
                    </div>
                  ) : step >= 0 ? (
                    <span style={{ color: C.cyan }}>
                      <Spinner /> reconciling {Math.min(step, AUDIT.length)}/{AUDIT.length} records <Bar value={Math.min(step, AUDIT.length) / AUDIT.length} width={16} />
                    </span>
                  ) : (
                    <span style={{ color: C.faint }}>waiting to run...</span>
                  )}
                </div>
                <div className="mt-4">
                  <Btn onClick={run} disabled={step >= 0 && !done} primary={step < 0}>
                    {step >= 0 && !done ? (
                      <>
                        <Spinner /> auditing
                      </>
                    ) : done ? (
                      "↻ run again"
                    ) : (
                      "▶ run the audit"
                    )}
                  </Btn>
                </div>
              </div>
            </div>
          </Box>
        </div>
      </Reveal>
    </section>
  );
}

function AgentCard({ a, i }: { a: (typeof AGENTS)[number]; i: number }) {
  const [hover, setHover] = useState(false);
  const [said, setSaid] = useState<{ text: string; n: number } | null>(null);
  return (
    <Reveal as="li" delay={(i % 3) * 100} className="h-full">
      <div onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} className="h-full">
        <Box title={<span style={{ color: FIG[a.id].color }}>{a.id.replace("boa.", "")}</span>} className="h-full" color={hover ? C.green : C.dim}>
          <div className="flex gap-[2ch]">
            <button
              type="button"
              aria-label={`say hi to the ${a.name}`}
              onClick={() => setSaid((s) => ({ text: LINES[a.id][((s?.n ?? -1) + 1) % LINES[a.id].length], n: (s?.n ?? -1) + 1 }))}
              className="shrink-0 cursor-pointer text-[15px] transition-transform active:translate-y-px"
            >
              <Figure id={a.id} wave={hover} />
            </button>
            <div className="min-w-0 text-[13.5px]">
              <div style={{ color: C.white }}>
                <Scramble key={hover ? "h" : "n"} text={a.name.toLowerCase()} play={hover || undefined} />
              </div>
              <div className="mt-1 leading-relaxed" style={{ color: C.dim }}>
                {a.job.toLowerCase()}
              </div>
              {said && (
                <div key={said.n} className="mt-2" style={{ color: C.green }}>
                  &gt; <Typewriter text={said.text} cps={60} cursor={false} />
                </div>
              )}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-[2ch] gap-y-1 text-[12.5px]">
            {a.tools.map((t) => (
              <Tip key={t.name} label={t.does.toLowerCase()}>
                <span tabIndex={0} className="cursor-help" style={{ color: C.cyan }}>
                  --{t.name}
                </span>
              </Tip>
            ))}
          </div>
        </Box>
      </div>
    </Reveal>
  );
}

function Agents() {
  return (
    <section id="agents" className="mx-auto max-w-[1100px] scroll-mt-16 px-4 py-20 sm:px-6">
      <Heading n="04" id="the-board" title="nine seats, one job each">
        each agent only gets the tools its job needs. hover a --flag to see what it does; click a face to say hi.
      </Heading>
      <ul className="mt-10 grid gap-[2ch] sm:grid-cols-2 lg:grid-cols-3">
        {AGENTS.map((a, i) => (
          <AgentCard key={a.id} a={a} i={i} />
        ))}
      </ul>
    </section>
  );
}

type Log = { n: number; time: string; who: string; text: string; hash: string };

function hashOf(prev: string, text: string) {
  let h = 0x811c9dc5;
  for (const c of prev + text) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, "0").slice(0, 6);
}

const SEED_LOG: [string, string][] = [
  ["boa.data", "gathered 3/3 sources for PCC/26/1189"],
  ["boa.logistics", "found ₹1,59,300 of ₹9,48,200 not supported"],
  ["boa.controls", "checked the rulebook: short-pay needs your OK"],
];

function buildLog(rows: [string, string][], from: Log[] = []) {
  const out = [...from];
  for (const [who, text] of rows) {
    const n = out.length;
    const prev = out.at(-1)?.hash ?? "000000";
    const s = 11 + n * 4;
    out.push({ n, time: `09:${String(40 + Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`, who, text, hash: hashOf(prev, text) });
  }
  return out;
}

function Approve() {
  const [status, setStatus] = useState<"pending" | "approving" | "approved" | "revising" | "reworking" | "rejected">("pending");
  const [log, setLog] = useState<Log[]>(() => buildLog(SEED_LOG));
  const [note, setNote] = useState("");
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.3, once: false });
  const timers = useRef<number[]>([]);
  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
  const add = (who: string, text: string) => setLog((l) => buildLog([[who, text]], l));

  const approve = () => {
    if (status !== "pending") return;
    setStatus("approving");
    later(900, () => {
      setStatus("approved");
      add("you", "approved the ₹1,59,300 short-pay");
    });
    later(1900, () => add("boa.payables", "scheduled ₹7,88,900 to patel cold chain"));
    later(2900, () => add("boa.liaison", "sent the gps evidence to the vendor"));
    later(3900, () => add("boa.controls", "saved precedent: no gps trip, no payment"));
  };
  const reject = () => {
    if (status !== "pending") return;
    setStatus("rejected");
    add("you", "rejected the short-pay. paying as billed");
  };
  const reset = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setLog(buildLog(SEED_LOG));
    setStatus("pending");
  };
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    setStatus("reworking");
    add("you", `said "yes, but": ${note.trim()}`);
    setNote("");
    later(1500, () => {
      add("boa.controls", "reworked the plan with your note");
      setStatus("pending");
    });
  };

  // Keyboard shortcuts while the section is on screen.
  useEffect(() => {
    if (!inView) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey) return;
      const k = e.key.toLowerCase();
      if (k === "y") approve();
      else if (k === "n") reject();
      else if (k === "b" && status === "pending") setStatus("revising");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  return (
    <section id="approve" className="mx-auto max-w-[1100px] scroll-mt-16 px-4 py-20 sm:px-6">
      <Heading n="05" id="you-make-the-calls" title="anything that matters waits for your OK">
        agents can&apos;t approve, and can&apos;t act above limits. try it with the keyboard: [y] approve, [b] yes-but, [n]
        reject.
      </Heading>
      <div ref={ref} className="mt-10 grid gap-[2ch] text-[13.5px] lg:grid-cols-2">
        <Reveal>
          <Box title={<span style={{ color: C.amber }}>! needs your OK</span>} color={status === "approved" ? C.green : status === "rejected" ? C.dim : C.amber} className="h-full">
            <div className="flex items-center gap-[2ch]">
              <Figure id="boa.controls" />
              <div>
                <div style={{ color: C.white }}>controls lead</div>
                <div style={{ color: C.dim }}>{status === "approved" ? "approved by you" : status === "rejected" ? "rejected by you" : "waiting on you"}</div>
              </div>
            </div>
            <div className="mt-4 text-[16px]" style={{ color: C.white }}>
              short-pay transporter <span style={{ color: C.red }}>{inr(159300)}</span>
            </div>
            <div className="mt-2 leading-relaxed" style={{ color: C.dim }}>
              patel cold chain billed 42 trips on PCC/26/1189. only 36 have a gps trip and a signed receipt. pay{" "}
              {inr(788900)} now, hold the rest.
            </div>
            <div className="mt-3">
              cites{" "}
              <Tip label="trips are payable only against a gps record and a signed receipt">
                <span tabIndex={0} className="cursor-help" style={{ color: C.cyan }}>
                  §9.3
                </span>
              </Tip>{" "}
              <Tip label="detention: ₹600/hr, capped at 8 hours a trip">
                <span tabIndex={0} className="cursor-help" style={{ color: C.cyan }}>
                  annex-b
                </span>
              </Tip>{" "}
              <span style={{ color: C.green }}>✓ verified</span>
            </div>
            <div className="mt-5 min-h-[2.5lh]">
              {(status === "pending" || status === "approving") && (
                <div className="flex flex-wrap gap-[2ch]">
                  <Btn primary onClick={approve} disabled={status === "approving"}>
                    {status === "approving" ? (
                      <>
                        <Spinner /> approving
                      </>
                    ) : (
                      "y · approve"
                    )}
                  </Btn>
                  <Btn onClick={() => setStatus("revising")} disabled={status === "approving"}>
                    b · yes, but...
                  </Btn>
                  <Btn onClick={reject} disabled={status === "approving"}>
                    n · reject
                  </Btn>
                </div>
              )}
              {(status === "revising" || status === "reworking") && (
                <form onSubmit={send} className="ascii-pop flex items-center gap-[1ch]">
                  <span style={{ color: C.green }}>yes, but &gt;</span>
                  <input
                    autoFocus
                    value={note}
                    disabled={status === "reworking"}
                    onChange={(e) => setNote(e.target.value)}
                    onKeyDown={(e) => e.key === "Escape" && setStatus("pending")}
                    placeholder="pay detention this once"
                    aria-label="your note"
                    className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#3a4636]"
                    style={{ color: C.white, borderBottom: `1px dashed ${C.dim}` }}
                  />
                  {status === "reworking" ? <Spinner /> : <Btn type="submit">send</Btn>}
                </form>
              )}
              {(status === "approved" || status === "rejected") && (
                <div className="ascii-pop flex flex-wrap items-center justify-between gap-[2ch]">
                  {status === "approved" ? (
                    <pre className="glow m-0 leading-none" style={{ color: C.green }}>
                      {"╔══════════════╗\n║  APPROVED ✓  ║\n╚══════════════╝"}
                    </pre>
                  ) : (
                    <span style={{ color: C.dim }}>rejected. the bill will be paid as billed.</span>
                  )}
                  <Btn onClick={reset}>{status === "rejected" ? "undo" : "reset"}</Btn>
                </div>
              )}
            </div>
          </Box>
        </Reveal>
        <Reveal delay={120}>
          <Box title={<span>audit.log <span style={{ color: C.green }}>● sealed</span></span>} className="h-full">
            <div style={{ color: C.dim }}>$ tail -f audit.log</div>
            <div className="mt-2 max-h-[22lh] overflow-y-auto">
              {log.map((l, i) => (
                <div key={l.n} className={`grid grid-cols-[9ch_1fr_8ch] gap-[1ch] py-0.5 ${i >= SEED_LOG.length ? "ascii-pop" : ""}`}>
                  <span style={{ color: C.dim }}>{l.time}</span>
                  <span>
                    <span style={{ color: FIG[l.who]?.color ?? C.fg }}>{(AGENT_NAMES[l.who] ?? l.who).toLowerCase()}</span> {l.text}
                  </span>
                  <Tip label={`sealed to #${log[i - 1]?.hash ?? "000000"}`} align="end">
                    <span tabIndex={0} className="cursor-help text-right" style={{ color: C.faint }}>
                      #{l.hash}
                    </span>
                  </Tip>
                </div>
              ))}
              <Cursor className="text-[#7bdc65]" />
            </div>
          </Box>
        </Reveal>
      </div>
    </section>
  );
}

const QA = {
  sarvam: [
    ["runway", "what's our runway?", "cash of ₹110.61 crore lasts about 129 months at the average free cash flow burn of −₹85.69 lakh a month."],
    ["mom", "what is our mom profit?", "net profit rose ₹35.20 lakh (+24.6%), from ₹1.43 crore in oct to ₹1.78 crore in nov (mtd)."],
    ["budget", "are we over budget anywhere?", "yes: data labelling +₹47.55 lakh (+13.6%), marketing +₹33.43 lakh (+17.6%), legal +₹29.72 lakh (+25%)."],
    ["tokens", "inference cost per million tokens?", "nov 2026 (mtd): ₹4.65 per million tokens."],
  ],
  amul: [
    ["milk", "how much milk did we procure?", "nov (mtd): 391.5 lakh litres, 13.98 lakh a day, at ₹47.00 a litre."],
    ["freight", "is freight over budget?", "yes. cold-chain freight is ₹4.47 crore (+6.4%) over budget year to date."],
    ["vendors", "which vendors do we owe the most?", "village dairy societies at ₹61.67 crore, then gujarat polyfilms at ₹6.00 crore."],
    ["debt", "debt and interest cover?", "borrowings are ₹350.00 crore and interest cover is 4.9x."],
  ],
} as const;

type Co = keyof typeof QA;

function Ask() {
  const [co, setCo] = useState<Co>("sarvam");
  const [msgs, setMsgs] = useState<{ n: number; q: string; a: string | null }[]>([]);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const n = useRef(0);
  const timer = useRef(0);
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.4 });
  const started = useRef(false);
  const thread = useRef<HTMLDivElement>(null);

  const ask = (q: string, a: string) => {
    if (busy) return;
    const id = ++n.current;
    setBusy(true);
    setMsgs((m) => [...m, { n: id, q, a: null }]);
    timer.current = window.setTimeout(() => setMsgs((m) => m.map((x) => (x.n === id ? { ...x, a } : x))), 1000);
  };

  useEffect(() => {
    if (!inView || started.current) return;
    started.current = true;
    const t = window.setTimeout(() => {
      const [, q, a] = QA.sarvam[0];
      ask(q, a);
    }, 400);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView]);

  useEffect(() => {
    thread.current?.scrollTo({ top: thread.current.scrollHeight, behavior: "smooth" });
  }, [msgs]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const switchCo = (c: Co) => {
    window.clearTimeout(timer.current);
    setBusy(false);
    setMsgs([]);
    setCo(c);
  };

  return (
    <section id="ask" className="mx-auto max-w-[1100px] scroll-mt-16 px-4 py-20 sm:px-6">
      <Heading n="06" id="ask-your-books" title="ask anything. get the number.">
        the controls lead answers in plain words, straight from your ledgers. every number below is simulated.
      </Heading>
      <Reveal delay={100} className="mt-10">
        <div ref={ref}>
          <Box title={<span>boa repl <span style={{ color: C.dim }}>--company={co}</span></span>} double color={C.green}>
            <div className="flex flex-wrap items-center gap-[1ch] text-[13px]">
              <span style={{ color: C.dim }}>company:</span>
              {(Object.keys(QA) as Co[]).map((c) => (
                <button key={c} type="button" onClick={() => switchCo(c)} className={`ascii-btn px-[1ch] ${co === c ? "ascii-btn-primary" : ""}`}>
                  {c === "sarvam" ? "sarvam-ai" : "amul"}
                </button>
              ))}
              <a href={`${APP_URL}/c/${co}`} className="ascii-btn ml-auto px-[1ch]">
                open live ↗
              </a>
            </div>
            <div ref={thread} className="mt-4 h-[12lh] overflow-y-auto text-[13.5px] leading-relaxed" aria-live="polite">
              {msgs.length === 0 && (
                <div style={{ color: C.dim }}>
                  # pick a command below, or type your own <Cursor />
                </div>
              )}
              {msgs.map((m) => (
                <div key={m.n} className="mb-3">
                  <div>
                    <span style={{ color: C.green }}>boa&gt;</span> <span style={{ color: C.white }}>ask &quot;{m.q}&quot;</span>
                  </div>
                  <div className="pl-[2ch]">
                    {m.a === null ? (
                      <div style={{ color: C.cyan }}>
                        <Spinner /> reading the ledgers...
                        <div>
                          <Shimmer width={36} />
                        </div>
                      </div>
                    ) : (
                      <span>
                        <span style={{ color: C.violet }}>controls-lead:</span> <Typewriter text={m.a} cps={90} cursor={false} onDone={() => setBusy(false)} />
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-[2ch] gap-y-1 text-[13px]">
              {QA[co].map(([cmd, q, a]) => (
                <button key={cmd} type="button" disabled={busy} onClick={() => ask(q, a)} className="ascii-btn px-[0.5ch] disabled:opacity-40">
                  ./{cmd}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const q = draft.trim();
                if (!q) return;
                setDraft("");
                ask(q, `i can only answer the sample commands here. ask me anything about ${co}'s books in the live demo.`);
              }}
              className="mt-3 flex items-center gap-[1ch] text-[13.5px]"
              style={{ borderTop: `1px dashed ${C.faint}`, paddingTop: "0.6lh" }}
            >
              <span style={{ color: C.green }}>boa&gt;</span>
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder='ask "who owes us the most?"'
                aria-label="ask about your books"
                className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#3a4636]"
                style={{ color: C.white }}
              />
              <Btn type="submit" disabled={busy || !draft.trim()}>
                ⏎
              </Btn>
            </form>
          </Box>
        </div>
      </Reveal>
    </section>
  );
}

const TOUR = [
  ["canvas", "/boa/amul.jpg", "the canvas: you in the middle, agents around you, findings as cards."],
  ["graph", "/boa/amul-knowledge-graph.jpg", "the company map: departments, vendors, systems and policies."],
  ["rules", "/boa/amul-rulebook.jpg", "the team follows only rules you've approved."],
  ["audit", "/boa/amul-audit-trail.jpg", "tamper-proof: each entry is sealed to the one before it."],
  ["onboard", "/boa/onboard.jpg", "tell boa who you are. the company map grows as it learns."],
];

function TourImage({ src, alt }: { src: string; alt: string }) {
  const [loaded, setLoaded] = useState(false);
  const [p, setP] = useState(0);
  useEffect(() => {
    if (loaded) return;
    const id = window.setInterval(() => setP((v) => Math.min(0.92, v + 0.06)), 60);
    return () => window.clearInterval(id);
  }, [loaded]);
  return (
    <div className="relative aspect-[16/10] w-full overflow-hidden" style={{ background: "#0f130e" }}>
      {!loaded && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[13px]" style={{ color: C.cyan }}>
          <span>
            <Spinner /> loading {src.split("/").pop()}
          </span>
          <Bar value={p} width={24} />
        </div>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={(img) => {
          if (img?.complete && img.naturalWidth) setLoaded(true);
        }}
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        className={`h-full w-full object-cover object-top transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
        style={{ filter: "grayscale(1) contrast(1.15) brightness(0.85) sepia(0.5) hue-rotate(55deg) saturate(1.4)" }}
      />
    </div>
  );
}

function Demos() {
  const [tab, setTab] = useState(0);
  const [, src, caption] = TOUR[tab];
  return (
    <section id="demos" className="mx-auto max-w-[1100px] scroll-mt-16 px-4 py-20 sm:px-6">
      <Heading n="07" id="live-demos" title="watch the agents work a real-looking company">
        two simulated companies, running live. all records are made up; boa isn&apos;t affiliated with either.
      </Heading>
      <div className="mt-10 grid gap-[2ch] text-[13.5px] md:grid-cols-2">
        {[
          ["sarvam", "sarvam-ai", "full-stack sovereign ai lab, bengaluru", "gpu bills past shutdown, unbilled api usage, late gst filers.", 7, 0],
          ["amul", "amul", "dairy cooperative and fmcg brand, anand", "milk bills vs lab fat/snf, scheme claims vs dms, freight vs gps.", 8, 2],
        ].map(([slug, name, what, body, agents, open], i) => (
          <Reveal key={slug as string} delay={i * 120}>
            <a href={`${APP_URL}/c/${slug}`} className="group block">
              <Box title={<span>~/demos/{name}</span>} color={C.dim} className="transition-colors group-hover:[&_*]:border-current">
                <div style={{ color: C.dim }}>$ cat README</div>
                <div className="mt-1" style={{ color: C.white }}>
                  {what}
                </div>
                <div className="mt-1 leading-relaxed">{body}</div>
                <div className="mt-3 flex flex-wrap gap-[2ch]">
                  <span style={{ color: C.green }}>agents={agents}</span>
                  <span style={{ color: (open as number) ? C.amber : C.green }}>open_cases={open}</span>
                  <span className="ascii-btn ml-auto px-[1ch] group-hover:bg-[#7bdc65] group-hover:text-[#0b0d0a]">open ↗</span>
                </div>
              </Box>
            </a>
          </Reveal>
        ))}
      </div>
      <Reveal delay={150} className="mt-12">
        <div className="flex flex-wrap items-center gap-[1ch] text-[13px]">
          <span style={{ color: C.dim }}>$ boa tour --screen=</span>
          {TOUR.map(([name], i) => (
            <button key={name} type="button" onClick={() => setTab(i)} className={`ascii-btn px-[1ch] ${tab === i ? "ascii-btn-primary" : ""}`}>
              {name}
            </button>
          ))}
        </div>
        <div className="mt-3 border p-[1ch]" style={{ borderColor: C.dim }}>
          <TourImage key={src} src={src} alt={caption} />
        </div>
        <p key={caption} className="ascii-pop mt-2 text-[13px]" style={{ color: C.dim }}>
          # {caption}
        </p>
      </Reveal>
    </section>
  );
}

const FAQ = [
  ["what does boa need from us to start?", "your records, in whatever shape they're in: files, sheets or a database. agents read them, ask a few questions, map your company and hire themselves into the seats you need."],
  ["which agents will we get?", "it depends on your company. an ai lab gets a compute auditor and revenue assurance; a dairy co-op gets procurement, trade scheme and cold-chain auditors."],
  ["can an agent pay or approve on its own?", "no. agents can't approve, and can't act above limits. the gateway enforces it in code, and every attempt is logged."],
  ["how do i know why it made a call?", "each finding shows which sources disagree, which one it trusted and why, and the clause or rule behind it."],
  ["are sarvam ai and amul customers?", "no. they appear as simulated scenarios only, and every record in the demos is made up."],
];

function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section id="faq" className="mx-auto max-w-[1100px] scroll-mt-16 px-4 py-20 sm:px-6">
      <Heading n="08" id="faq" title="man boa" />
      <Reveal delay={100} className="mt-8 max-w-[80ch] text-[14px]">
        {FAQ.map(([q, a], i) => (
          <div key={q} style={{ borderBottom: `1px dashed ${C.faint}` }}>
            <button
              type="button"
              aria-expanded={open === i}
              onClick={() => setOpen(open === i ? -1 : i)}
              className="ascii-glitch flex w-full items-start gap-[1ch] py-3 text-left transition-colors hover:text-[#7bdc65]"
              style={{ color: open === i ? C.green : C.white }}
            >
              <span style={{ color: C.green }}>[{open === i ? "-" : "+"}]</span>
              {q}
            </button>
            {open === i && (
              <div className="pb-4 pl-[4ch] leading-relaxed" style={{ color: C.fg }}>
                <Typewriter key={q} text={a} cps={140} cursor={false} />
              </div>
            )}
          </div>
        ))}
      </Reveal>
    </section>
  );
}

const READY = [
  " ___ ___   _   _____   __ ___ ",
  "| _ \\ __| /_\\ |   \\ \\ / /|__ \\",
  "|   / _| / _ \\| |) \\ V /   /_/",
  "|_|_\\___/_/ \\_\\___/ |_|   (_) ",
];

function Cta() {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.5 });
  return (
    <section className="px-4 py-24 text-center sm:px-6" style={{ borderTop: `1px dashed ${C.faint}` }}>
      <div ref={ref} className="mx-auto max-w-[900px]">
        <pre aria-label="ready?" className="glow m-0 inline-block text-left text-[11px] leading-[1.1] sm:text-[16px]" style={{ color: C.green }}>
          {READY.join("\n")}
        </pre>
        <div className="mt-6 text-[15px]">
          <span style={{ color: C.green }}>$</span> <Typewriter text="boa onboard --company yours" play={inView} cps={22} />
        </div>
        <p className="mt-3 text-[13.5px]" style={{ color: C.dim }}>
          put a board of agents on your books, or watch them work a live demo first.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-[2ch]">
          <Btn href={ONBOARD_URL} primary>
            onboard your company →
          </Btn>
          <Btn href={DEMO_URL}>▶ watch the agents work</Btn>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  const [up, setUp] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setUp((v) => v + 1), 1000);
    return () => window.clearInterval(id);
  }, []);
  const hh = String(Math.floor(up / 3600)).padStart(2, "0");
  const mm = String(Math.floor(up / 60) % 60).padStart(2, "0");
  const ss = String(up % 60).padStart(2, "0");
  const cols: [string, [string, string][]][] = [
    ["./product", [["how it works", "#how"], ["live audit", "#audit"], ["agents", "#agents"], ["ask", "#ask"]]],
    ["./try", [["sarvam-ai demo", `${APP_URL}/c/sarvam`], ["amul demo", `${APP_URL}/c/amul`], ["onboard", ONBOARD_URL], ["about", "/about"]]],
    ["./themes", [["pixel landing", "/"], ["pixel office", "/office"], ["ascii (you are here)", "#top"]]],
  ];
  return (
    <footer className="px-4 pt-10 pb-8 text-[13px] sm:px-6" style={{ borderTop: `1px solid ${C.faint}` }}>
      <div className="mx-auto max-w-[1100px]">
        <div className="overflow-hidden whitespace-nowrap" style={{ color: C.faint }} aria-hidden>
          {"=-".repeat(120)}
        </div>
        <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <pre className="glow m-0 text-[10px] leading-[1.1]" style={{ color: C.green }}>
              {FIGLET_BOA.join("\n")}
            </pre>
            <p className="mt-3 leading-relaxed" style={{ color: C.dim }}>
              an autonomous finance team for any company.
            </p>
            <p className="mt-3" style={{ color: C.dim }}>
              <span style={{ color: C.green }}>●</span> all agents online · up {hh}:{mm}:{ss}
            </p>
          </div>
          {cols.map(([title, links]) => (
            <nav key={title} aria-label={title}>
              <div style={{ color: C.white }}>{title}</div>
              <ul className="mt-3 space-y-1.5">
                {links.map(([label, href]) => (
                  <li key={label}>
                    <a href={href} className="group" style={{ color: C.fg }}>
                      <span style={{ color: C.faint }} className="group-hover:text-[#7bdc65]">
                        &gt;{" "}
                      </span>
                      <span className="group-hover:text-[#7bdc65]">{label}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-10 flex flex-col-reverse items-start justify-between gap-4 pt-5 sm:flex-row sm:items-center" style={{ borderTop: `1px dashed ${C.faint}` }}>
          <p className="max-w-[90ch] leading-relaxed" style={{ color: C.dim }}>
            © 2026 boa · built from scratch for a fintech hackathon. product ideas inspired by{" "}
            <a href="https://trymoa.work" className="underline decoration-dotted underline-offset-4 hover:text-[#7bdc65]">
              moa
            </a>
            . sarvam ai and amul appear as simulated scenarios only.
          </p>
          <Btn onClick={() => smoothScrollTo(0)}>↑ top</Btn>
        </div>
        <div className="mt-6" style={{ color: C.faint }}>
          $ exit <Cursor />
        </div>
      </div>
    </footer>
  );
}

export function AsciiLanding() {
  useSmoothAnchors();
  return (
    <div className="ascii ascii-crt min-h-dvh">
      <Boot />
      <PromptNav />
      <Hero />
      <main>
        <Sources />
        <Stats />
        <How />
        <Principles />
        <Audit />
        <Agents />
        <Approve />
        <Ask />
        <Demos />
        <Faq />
      </main>
      <Cta />
      <Footer />
    </div>
  );
}
