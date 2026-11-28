"use client";

import { useId, useState } from "react";
import { Reveal } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";

const QUESTIONS = [
  {
    q: "What does boa need from us to start?",
    a: "Your records, in whatever shape they’re in: files, sheets or a database. Agents read them, ask you a few quick questions, build a map of your company and hire themselves into the seats you need.",
  },
  {
    q: "Which agents will we get?",
    a: "It depends on your company. An AI lab gets a Compute Auditor and Revenue Assurance; a dairy cooperative gets procurement, trade scheme and cold-chain auditors. Every team gets a Data Steward and a Controls Lead.",
  },
  {
    q: "Can an agent pay or approve anything on its own?",
    a: "No. Agents can’t approve, and can’t act above limits. You approve, reject or say “yes, but…”. The gateway enforces it in code, and every attempt is logged.",
  },
  {
    q: "How do I know why it made a call?",
    a: "Each finding shows which sources disagree, which one it trusted and why, and the clause or rule behind it.",
  },
  {
    q: "Does it learn from our decisions?",
    a: "Yes. Your corrections become precedents, and precedents become rules you approve. A call from March changes what happens in November.",
  },
  {
    q: "Are Sarvam AI and Amul customers?",
    a: "No. They appear as simulated scenarios only. boa isn’t affiliated with either company, and every record in the demos is made up.",
  },
];

export function Faq() {
  const [open, setOpen] = useState(0);
  const base = useId();

  return (
    <section id="faq" className="mx-auto max-w-[760px] scroll-mt-24 px-6 py-24 sm:py-28">
      <SectionHeading eyebrow="Questions" title="Good questions" />
      <div className="mt-12 space-y-2.5">
        {QUESTIONS.map((item, i) => {
          const isOpen = open === i;
          const id = `${base}-${i}`;
          return (
            <Reveal key={item.q} delay={i * 60}>
              <div
                className={`rounded-2xl border-2 border-white shadow-[0_4px_0_rgb(31_59_90/0.08)] transition-colors duration-200 ${
                  isOpen ? "bg-white" : "bg-white/60 hover:bg-white/85"
                }`}
              >
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={id}
                    onClick={() => setOpen(isOpen ? -1 : i)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[16px] font-semibold text-[#1f3b5a]"
                  >
                    {item.q}
                    <span
                      aria-hidden
                      className={`relative flex size-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-200 ${
                        isOpen ? "bg-[#1f3b5a] text-white" : "bg-[#e7f4fb] text-[#2f7fb0]"
                      }`}
                    >
                      <span className="absolute h-[2px] w-3 bg-current" />
                      <span
                        className={`absolute h-3 w-[2px] bg-current transition-transform duration-300 ${isOpen ? "scale-y-0" : ""}`}
                      />
                    </span>
                  </button>
                </h3>
                <div
                  id={id}
                  role="region"
                  className={`grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  }`}
                >
                  <div className="overflow-hidden">
                    <p
                      className={`px-5 pb-5 text-[15px] leading-[1.7] text-[#2c4560] transition-opacity duration-300 ${
                        isOpen ? "opacity-100" : "opacity-0"
                      }`}
                    >
                      {item.a}
                    </p>
                  </div>
                </div>
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
