"use client";

import Link from "next/link";
import { PixelChevron } from "@/components/ui/loaders";
import { GrassEdge } from "@/components/ui/pixel-edges";
import { useSmoothAnchors } from "@/components/ui/smooth-scroll";
import { DEMO_URL, ONBOARD_URL } from "./crew";
import { MeadowScene } from "./meadow";
import { Roamers } from "./roamers";
import { AskBooks } from "./sections/ask-books";
import { Control } from "./sections/control";
import { Crew } from "./sections/crew";
import { Cta } from "./sections/cta";
import { Demos } from "./sections/demos";
import { Faq } from "./sections/faq";
import { HowItWorks } from "./sections/how-it-works";
import { LiveAudit } from "./sections/live-audit";
import { Principles } from "./sections/principles";
import { Stats } from "./sections/stats";
import { WorksWith } from "./sections/works-with";
import { SiteFooter } from "./site-footer";
import { SiteNav } from "./site-nav";
import { Splash } from "./splash";

export function Landing() {
  useSmoothAnchors();

  return (
    <>
      <Splash />
      <SiteNav />
      <div id="top" className="relative h-dvh overflow-hidden bg-[#45b4ee]">
        <MeadowScene />
        <Roamers />
        <Link
          href="/about"
          className="absolute top-5 right-6 z-[250] text-[15px] font-semibold text-white/90 transition-colors hover:text-white"
        >
          About
        </Link>
        <header className="pointer-events-none absolute inset-x-0 top-0 z-[200] flex h-[62%] flex-col items-center justify-center px-6 text-center">
          <h1 className="text-[96px] leading-none font-semibold tracking-[-0.05em] text-white sm:text-[160px]">boa</h1>
          <p className="mt-3 max-w-[460px] text-[17px] leading-relaxed font-medium text-white sm:text-[20px]">
            An autonomous finance team for any company
          </p>
          <div className="pointer-events-auto mt-8 flex flex-wrap justify-center gap-3">
            <div className="group relative">
              <a
                href={DEMO_URL}
                className="flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-[15px] font-semibold text-[#1f3b5a] shadow-[0_4px_0_rgb(31_59_90/0.18)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
              >
                <span className="h-0 w-0 border-y-[6px] border-l-[9px] border-y-transparent border-l-current" />
                Watch the agents work
              </a>
              {/* Peek at the live demo on hover. */}
              <div className="invisible absolute top-full left-1/2 w-[300px] -translate-x-1/2 translate-y-1 pt-4 opacity-0 transition-all duration-200 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
                <a
                  href={DEMO_URL}
                  aria-label="Open the live Sarvam AI demo"
                  className="relative block w-full overflow-hidden rounded-xl border-[3px] border-white bg-[#1f3b5a] shadow-[0_6px_0_rgb(31_59_90/0.2)]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/boa/sarvam.jpg" alt="" className="aspect-video w-full object-cover object-left-top" />
                  <span className="absolute inset-0 flex items-center justify-center bg-[#1f3b5a]/10">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/95 shadow">
                      <span className="ml-1 h-0 w-0 border-y-[8px] border-l-[12px] border-y-transparent border-l-[#1f3b5a]" />
                    </span>
                  </span>
                  <span className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                    <span className="live-ping size-1.5 rounded-full bg-[#7bbf38]" />
                    Live demo · Sarvam AI
                  </span>
                </a>
              </div>
            </div>
            <a
              href={ONBOARD_URL}
              className="flex items-center gap-2 rounded-xl bg-[#1f3b5a] px-6 py-3 text-[15px] font-semibold text-white shadow-[0_4px_0_rgb(0_0_0/0.18)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
            >
              Onboard a company
              <span aria-hidden>→</span>
            </a>
          </div>
        </header>
        <a
          href="#works-with"
          className="absolute bottom-5 left-1/2 z-[150] flex -translate-x-1/2 items-center gap-2 rounded-full bg-white/90 py-1.5 pr-3 pl-3.5 text-[13px] font-semibold text-[#1f3b5a] shadow-[0_3px_0_rgb(31_59_90/0.15)] backdrop-blur-sm transition-transform hover:-translate-y-0.5"
        >
          Meet the board
          <PixelChevron className="scroll-cue" />
        </a>
      </div>
      <GrassEdge />
      <main className="bg-[#fbf8ef]">
        <WorksWith />
        <Stats />
        <HowItWorks />
        <Principles />
        <LiveAudit />
        <Crew />
        <Control />
        <AskBooks />
        <Demos />
        <Faq />
      </main>
      <Cta />
      <SiteFooter />
    </>
  );
}
