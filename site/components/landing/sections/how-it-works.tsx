"use client";

import { Reveal } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";
import { useInView } from "@/components/ui/use-in-view";
import { AGENT_NAMES } from "../crew";
import { Sprite } from "../sprite";

const STEPS = [
  {
    agent: "you",
    title: "Tell us who you are",
    body: "Your name, your company and one line about what you do. Add a website and boa reads it too.",
  },
  {
    agent: "boa.data",
    title: "Hand over your records",
    body: "Files, sheets or a database, in whatever shape they're in. The Data Steward reads them all.",
  },
  {
    agent: "boa.controls",
    title: "A short interview",
    body: "A few quick questions fill the gaps and build a map of who you pay, who pays you and who approves what.",
  },
  {
    agent: "boa.contract",
    title: "Your team hires itself",
    body: "Agents take the seats your company needs, then start reconciling, disputing and recovering money.",
  },
];

export function HowItWorks() {
  const [lineRef, lineIn] = useInView<HTMLDivElement>({ threshold: 0.4 });
  return (
    <section id="how" className="mx-auto max-w-[1040px] scroll-mt-24 px-6 py-24 sm:py-28">
      <SectionHeading eyebrow="How it works" title="Tell us who you are. We’ll figure out the rest.">
        Onboarding takes four steps. Agents read your records, interview you briefly and hire themselves into the seats you need.
      </SectionHeading>

      <div ref={lineRef} className="relative mt-14">
        {/* Dotted path joining the steps, which fills in as the section comes into view. */}
        <div aria-hidden className="absolute top-[54px] right-[12.5%] left-[12.5%] hidden h-1 md:block">
          <div className="h-full w-full bg-[linear-gradient(90deg,#1f3b5a26_50%,transparent_50%)] bg-[length:8px_4px]" />
          <div
            className="absolute inset-y-0 left-0 bg-[linear-gradient(90deg,#45b4ee_50%,transparent_50%)] bg-[length:8px_4px] transition-[width] duration-[1600ms] ease-out"
            style={{ width: lineIn ? "100%" : "0%" }}
          />
        </div>

        <ol className="relative grid gap-4 md:grid-cols-4">
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.title} delay={150 + i * 140}>
              <div className="group flex h-full flex-col items-center rounded-2xl border-2 border-white bg-white/70 p-5 text-center shadow-[0_4px_0_rgb(31_59_90/0.08)] transition-transform duration-200 hover:-translate-y-1">
                <span className="relative flex size-[72px] items-center justify-center rounded-2xl bg-[#e7f4fb] ring-4 ring-[#fbf8ef]">
                  <span className="crew-hop">
                    <Sprite actorId={s.agent} size={44} />
                  </span>
                  <span className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-lg bg-[#1f3b5a] text-[12px] font-bold text-white shadow-[0_2px_0_rgb(0_0_0/0.2)]">
                    {i + 1}
                  </span>
                </span>
                <span className="mt-2 text-[12px] font-semibold text-[#2f7fb0]">{AGENT_NAMES[s.agent]}</span>
                <h3 className="mt-3 text-[18px] leading-tight font-semibold tracking-[-0.02em] text-[#1f3b5a]">{s.title}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#2c4560]/85">{s.body}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
