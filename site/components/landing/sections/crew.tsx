"use client";

import { useRef, useState } from "react";
import { Reveal } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";
import { Tooltip } from "@/components/ui/tooltip";
import { AGENTS, LINES } from "../crew";
import { Sprite } from "../sprite";

export function Crew() {
  // Which agent is talking, and a counter so the same agent can be clicked again.
  const [said, setSaid] = useState<{ id: string; text: string; n: number } | null>(null);
  const timer = useRef(0);

  const sayHi = (id: string) => {
    const lines = LINES[id];
    setSaid((prev) => {
      // Cycle through the lines so repeated clicks never repeat back to back.
      const last = prev?.id === id ? lines.indexOf(prev.text) : -1;
      return { id, text: lines[(last + 1) % lines.length], n: (prev?.n ?? 0) + 1 };
    });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSaid(null), 2800);
  };

  return (
    <section id="crew" className="mx-auto max-w-[1040px] scroll-mt-24 px-6 py-24 sm:py-28">
      <SectionHeading eyebrow="The board" title="Nine seats, one job each">
        Agents hire themselves into the seats your company needs, and each one only gets the tools its job needs. Hover a
        tool to see what it does, or click an agent to say hi.
      </SectionHeading>

      <ul className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {AGENTS.map((a, i) => (
          <Reveal as="li" key={a.id} delay={(i % 3) * 110}>
            <div className="group flex h-full flex-col rounded-2xl border-2 border-white bg-white/70 p-5 shadow-[0_4px_0_rgb(31_59_90/0.08)] transition duration-200 hover:-translate-y-1 hover:bg-white hover:shadow-[0_6px_0_rgb(31_59_90/0.1)]">
              <div className="flex items-center gap-4">
                <div className="relative">
                  {said?.id === a.id && (
                    <div
                      key={said.n}
                      className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 whitespace-nowrap"
                    >
                      <div className="px-say relative rounded-lg border-2 border-[#1f3b5a] bg-white px-2 py-1 text-[12px] leading-none font-semibold text-[#1f3b5a] shadow-[0_2px_0_rgb(31_59_90/0.2)]">
                        {said.text}
                        <span className="absolute top-full left-1/2 -mt-px size-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border-r-2 border-b-2 border-[#1f3b5a] bg-white" />
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => sayHi(a.id)}
                    aria-label={`Say hi to the ${a.name}`}
                    className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-[#e7f4fb] transition-transform active:scale-95"
                  >
                    <span className="crew-hop">
                      <Sprite actorId={a.id} size={40} />
                    </span>
                  </button>
                </div>
                <div>
                  <h3 className="text-[17px] font-semibold text-[#1f3b5a]">{a.name}</h3>
                  <p className="text-[14px] leading-snug text-[#2c4560]/80">{a.job}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5 border-t-2 border-dashed border-[#1f3b5a]/8 pt-4">
                {a.tools.map((t) => (
                  <Tooltip key={t.name} label={t.does} side="top">
                    <code
                      tabIndex={0}
                      className="cursor-default rounded-md bg-[#1f3b5a]/5 px-1.5 py-0.5 font-mono text-[12px] text-[#1f3b5a]/80 transition-colors hover:bg-[#1f3b5a]/10"
                    >
                      {t.name}
                    </code>
                  </Tooltip>
                ))}
              </div>
            </div>
          </Reveal>
        ))}
      </ul>

      <Reveal delay={120} className="mt-3">
        <div className="flex items-center gap-4 rounded-2xl border-2 border-dashed border-[#1f3b5a]/15 p-5">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-[#fdf3d8]">
            <Sprite actorId="you" size={44} />
          </span>
          <p className="text-[15px] leading-snug text-[#2c4560]">
            <span className="font-semibold text-[#1f3b5a]">And then there&apos;s you.</span> A Controls Lead and a Vendor
            Liaison work alongside the board, but anything that matters waits for your OK.
          </p>
        </div>
      </Reveal>
    </section>
  );
}
