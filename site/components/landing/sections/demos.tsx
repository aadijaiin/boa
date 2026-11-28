"use client";

import { useState } from "react";
import { Reveal } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";
import { SkeletonImage } from "@/components/ui/skeleton-image";
import { Tooltip } from "@/components/ui/tooltip";
import { APP_URL, ONBOARD_URL } from "../crew";
import { Sprite } from "../sprite";

const COMPANIES = [
  {
    slug: "sarvam",
    name: "Sarvam AI",
    what: "Full-stack sovereign AI lab, Bengaluru",
    body: "GPU providers bill past shutdown, API usage goes unbilled, and data-labelling vendors file GST late. Seven agents reconcile Yotta, E2E and AWS against cluster logs.",
    agents: 7,
    open: 0,
    crew: ["boa.data", "boa.compute", "boa.revenue", "boa.contract", "boa.gst"],
  },
  {
    slug: "amul",
    name: "Amul",
    what: "Dairy cooperative and FMCG brand, Anand",
    body: "Village society milk bills checked against lab fat/SNF, distributor scheme claims against DMS sales, and reefer freight against GPS trips. Eight agents, one controller.",
    agents: 8,
    open: 2,
    crew: ["boa.data", "boa.procurement", "boa.trade", "boa.logistics", "boa.payables"],
  },
];

const TOUR = [
  { id: "canvas", label: "Canvas", src: "/boa/amul.jpg", caption: "The canvas. You sit in the middle, the agents sit around you, and their findings show up as cards while they work." },
  { id: "graph", label: "Knowledge graph", src: "/boa/amul-knowledge-graph.jpg", caption: "The company map: departments, vendors, systems, policies and the agents that own them." },
  { id: "rules", label: "Rulebook", src: "/boa/amul-rulebook.jpg", caption: "The team follows only rules you've approved. Some come from your past books, others from notes you left on cases." },
  { id: "audit", label: "Audit trail", src: "/boa/amul-audit-trail.jpg", caption: "Nothing can be edited or deleted, and each entry is sealed to the one before it." },
  { id: "onboard", label: "Onboarding", src: "/boa/onboard.jpg", caption: "Tell boa who you are. Your company map grows as agents read your records and your answers." },
];

export function Demos() {
  const [tab, setTab] = useState(TOUR[0].id);
  const current = TOUR.find((t) => t.id === tab)!;

  return (
    <section id="demos" className="mx-auto max-w-[1040px] scroll-mt-24 px-6 py-24 sm:py-28">
      <SectionHeading eyebrow="Live demos" title="Watch the agents work a real-looking company">
        Two simulated companies, running live. All records are made up; boa isn&apos;t affiliated with either company.
      </SectionHeading>

      <div className="mt-14 grid gap-3 md:grid-cols-2">
        {COMPANIES.map((c, i) => (
          <Reveal key={c.slug} delay={i * 120}>
            <a
              href={`${APP_URL}/c/${c.slug}`}
              className="group flex h-full flex-col rounded-[22px] border-2 border-white bg-white/70 p-6 shadow-[0_4px_0_rgb(31_59_90/0.08)] transition duration-200 hover:-translate-y-1 hover:bg-white hover:shadow-[0_6px_0_rgb(31_59_90/0.1)]"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-[22px] leading-tight font-semibold tracking-[-0.02em] text-[#1f3b5a]">{c.name}</h3>
                  <p className="mt-1 text-[14px] text-[#2c4560]/70">{c.what}</p>
                </div>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#e7f4fb] text-[#2f7fb0] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  ↗
                </span>
              </div>
              <p className="mt-4 flex-1 text-[15px] leading-[1.65] text-[#2c4560]/90">{c.body}</p>
              <div className="mt-5 flex items-center justify-between gap-3 border-t-2 border-dashed border-[#1f3b5a]/8 pt-4">
                <div className="flex -space-x-2">
                  {c.crew.map((id) => (
                    <span key={id} className="flex size-9 items-center justify-center rounded-xl bg-[#e7f4fb] ring-2 ring-white transition-transform duration-200 group-hover:-translate-y-0.5">
                      <Sprite actorId={id} size={24} />
                    </span>
                  ))}
                </div>
                <div className="flex gap-1.5 text-[12px] font-bold">
                  <span className="rounded-md bg-[#1f3b5a]/6 px-2 py-1 text-[#1f3b5a]">{c.agents} agents</span>
                  <span className={`rounded-md px-2 py-1 ${c.open ? "bg-[#fdf3d8] text-[#a36a12]" : "bg-[#e9f5dc] text-[#3f8a2f]"}`}>
                    {c.open} open {c.open === 1 ? "case" : "cases"}
                  </span>
                </div>
              </div>
            </a>
          </Reveal>
        ))}
      </div>

      {/* A quick tour of the app, one screen at a time. */}
      <Reveal delay={150} className="mt-16">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[18px] font-semibold tracking-[-0.02em] text-[#1f3b5a]">Take the tour</p>
          <div role="tablist" aria-label="App screens" className="flex flex-wrap gap-1 rounded-xl bg-[#1f3b5a]/6 p-1">
            {TOUR.map((t) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold transition duration-200 ${
                  tab === t.id ? "bg-white text-[#1f3b5a] shadow-[0_2px_0_rgb(31_59_90/0.1)]" : "text-[#1f3b5a]/55 hover:text-[#1f3b5a]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 overflow-hidden rounded-[22px] border-4 border-white bg-white shadow-[0_6px_0_rgb(31_59_90/0.14)] ring-1 ring-[#1f3b5a]/10">
          <div className="flex items-center gap-3 border-b-2 border-[#1f3b5a]/6 px-4 py-2.5">
            <span className="flex gap-1.5" aria-hidden>
              <span className="size-2.5 rounded-full bg-[#ff9fbd]" />
              <span className="size-2.5 rounded-full bg-[#ffd95c]" />
              <span className="size-2.5 rounded-full bg-[#9bd551]" />
            </span>
            <span className="min-w-0 flex-1 truncate rounded-lg bg-[#1f3b5a]/5 px-3 py-1 text-center font-mono text-[12px] text-[#1f3b5a]/50">
              boa-lake.vercel.app/{tab === "onboard" ? "onboard" : "c/amul"}
            </span>
            <Tooltip label="Open this screen live" side="bottom" align="end">
              <a
                href={tab === "onboard" ? ONBOARD_URL : `${APP_URL}/c/amul`}
                aria-label="Open this screen live"
                className="flex size-7 items-center justify-center rounded-lg text-[#1f3b5a]/50 transition-colors hover:bg-[#1f3b5a]/5 hover:text-[#1f3b5a]"
              >
                ↗
              </a>
            </Tooltip>
          </div>
          {/* Keyed by tab so each screen shows its own skeleton until it loads. */}
          <SkeletonImage key={current.id} src={current.src} alt={`${current.label} in the boa app`} width={2160} height={1350} className="w-full" />
        </div>
        <p key={current.id} className="el-enter mt-3 text-center text-[14px] leading-relaxed text-[#1f3b5a]/60">
          {current.caption}
        </p>
      </Reveal>
    </section>
  );
}
