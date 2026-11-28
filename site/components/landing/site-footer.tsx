"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { LogoMark } from "@/components/ui/logo";
import { PixelSpinner } from "@/components/ui/loaders";
import { GrassEdge } from "@/components/ui/pixel-edges";
import { smoothScrollTo } from "@/components/ui/smooth-scroll";
import { Tooltip } from "@/components/ui/tooltip";
import { APP_URL, ONBOARD_URL } from "./crew";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "How it works", href: "/#how" },
      { label: "Live audit", href: "/#live" },
      { label: "The agents", href: "/#crew" },
      { label: "Ask your books", href: "/#ask" },
      { label: "Questions", href: "/#faq" },
    ],
  },
  {
    title: "Try it",
    links: [
      { label: "Sarvam AI demo", href: `${APP_URL}/c/sarvam` },
      { label: "Amul demo", href: `${APP_URL}/c/amul` },
      { label: "Onboard a company", href: ONBOARD_URL },
      { label: "About boa", href: "/about" },
      { label: "boa HQ (test UI)", href: "/office" },
    ],
  },
];

function Changelog() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [shake, setShake] = useState(0);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setState("error");
      setShake((n) => n + 1);
      return;
    }
    // Not wired to a mailing list yet; this only confirms locally.
    setState("sending");
    window.setTimeout(() => setState("done"), 1100);
  };

  if (state === "done") {
    return (
      <p className="done-pop flex items-center gap-2 rounded-xl bg-white/10 px-4 py-3 text-[14px] font-semibold text-white">
        <LogoMark size={12} />
        You&apos;re on the list. See you next release.
      </p>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      <div key={shake} className={`flex gap-2 ${shake ? "px-shake" : ""}`}>
        <input
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (state === "error") setState("idle");
          }}
          placeholder="you@company.in"
          aria-label="Email address"
          aria-invalid={state === "error"}
          aria-describedby="changelog-hint"
          disabled={state === "sending"}
          className={`min-w-0 flex-1 rounded-xl border-2 bg-white/8 px-4 py-2.5 text-[15px] text-white outline-none placeholder:text-white/35 focus:border-white/60 ${
            state === "error" ? "border-[#ff9fbd]" : "border-white/15"
          }`}
        />
        <button
          type="submit"
          disabled={state === "sending"}
          className="flex min-w-[96px] items-center justify-center gap-2 rounded-xl bg-white px-4 text-[14px] font-semibold text-[#1f3b5a] shadow-[0_3px_0_rgb(0_0_0/0.25)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:cursor-wait"
        >
          {state === "sending" ? <PixelSpinner size={13} /> : "Subscribe"}
        </button>
      </div>
      <p id="changelog-hint" className={`mt-2 text-[12px] ${state === "error" ? "text-[#ffb3cb]" : "text-white/45"}`}>
        {state === "error" ? "That email doesn't look right." : "One email per release. No spam, ever."}
      </p>
    </form>
  );
}

export function SiteFooter() {
  return (
    <footer className="on-dark bg-[#1f3b5a] text-white/70">
      <GrassEdge ground="#1f3b5a" />
      <div className="mx-auto max-w-[1040px] px-6 pt-14 pb-10">
        <div className="grid gap-12 md:grid-cols-[1.3fr_1fr_1fr_1.6fr]">
          <div>
            <Link href="/" className="inline-flex items-center gap-2 text-[24px] leading-none font-semibold tracking-[-0.03em] text-white">
              <LogoMark size={18} />
              boa
            </Link>
            <p className="mt-3 max-w-[220px] text-[14px] leading-relaxed">An autonomous finance team for any company.</p>
            <Tooltip label="Every agent answered its last health check" side="top">
              <span tabIndex={0} className="mt-5 inline-flex cursor-default items-center gap-2 rounded-full bg-white/8 px-3 py-1.5 text-[12px] font-semibold text-white/80">
                <span className="live-ping size-2 rounded-full bg-[#7bbf38]" />
                All agents online
              </span>
            </Tooltip>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <p className="text-[13px] font-semibold tracking-[0.06em] text-white uppercase">{col.title}</p>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <a href={l.href} className="group inline-flex items-center text-[14px] transition-colors hover:text-white">
                      <span className="h-[2px] w-0 bg-[#7bbf38] transition-[width,margin] duration-200 group-hover:mr-1.5 group-hover:w-2.5" />
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div>
            <p className="text-[13px] font-semibold tracking-[0.06em] text-white uppercase">Changelog</p>
            <p className="mt-4 mb-3 text-[14px] leading-relaxed">New seats, new sources and fixes, when they ship.</p>
            <Changelog />
          </div>
        </div>

        <div className="mt-14 flex flex-col-reverse items-start justify-between gap-4 border-t-2 border-white/8 pt-6 sm:flex-row sm:items-center">
          <p className="max-w-[640px] text-[13px] leading-relaxed">
            © 2026 boa · Built from scratch for a fintech hackathon. Product ideas inspired by{" "}
            <a href="https://trymoa.work" className="underline decoration-white/30 underline-offset-4 transition-colors hover:text-white">
              moa
            </a>
            . Sarvam AI and Amul appear as simulated scenarios only.
          </p>
          <div className="flex items-center gap-1">
            <Tooltip label="Back to top" align="end">
              <button
                type="button"
                aria-label="Back to top"
                onClick={() => smoothScrollTo(0)}
                className="flex size-9 items-center justify-center rounded-lg transition-colors hover:bg-white/10 hover:text-white"
              >
                <svg viewBox="0 0 7 4" width={14} height={8} shapeRendering="crispEdges" aria-hidden className="rotate-180">
                  {[0, 1, 2, 3, 4, 5, 6].map((x) => (
                    <rect key={x} x={x} y={3 - Math.abs(3 - x)} width={1} height={1} fill="currentColor" />
                  ))}
                </svg>
              </button>
            </Tooltip>
          </div>
        </div>
      </div>
    </footer>
  );
}
