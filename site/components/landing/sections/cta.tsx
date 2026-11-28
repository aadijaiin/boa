import { DitherEdge } from "@/components/ui/pixel-edges";
import { Reveal } from "@/components/ui/reveal";
import { DEMO_URL, ONBOARD_URL } from "../crew";
import { MeadowScene } from "../meadow";
import { Roamers } from "../roamers";

export function Cta({
  title = "Put a board of agents on your books",
  body = "Onboard your company in a few minutes, or watch the agents work a live demo first.",
}: {
  title?: string;
  body?: string;
}) {
  return (
    <section aria-label="Get started">
      <DitherEdge from="#fbf8ef" to="#45b4ee" />
      <div className="relative h-[clamp(460px,48vw,720px)] overflow-hidden bg-[#45b4ee]">
        <div className="absolute bottom-0 left-1/2 aspect-video w-[max(100%,820px)] -translate-x-1/2">
          <MeadowScene />
        </div>
        <Roamers />
        <div className="pointer-events-none absolute inset-x-0 top-[14%] z-[200] flex flex-col items-center px-6 text-center">
          <Reveal>
            <p className="text-[32px] leading-tight font-semibold tracking-[-0.03em] text-white sm:text-[44px]">{title}</p>
            <p className="mx-auto mt-3 max-w-[520px] text-[17px] leading-relaxed font-medium text-white/90">{body}</p>
          </Reveal>
          <Reveal delay={120} className="pointer-events-auto mt-7 flex flex-wrap justify-center gap-3">
            <a
              href={ONBOARD_URL}
              className="flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-[15px] font-semibold text-[#1f3b5a] shadow-[0_4px_0_rgb(31_59_90/0.18)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
            >
              Onboard your company
              <span aria-hidden>→</span>
            </a>
            <a
              href={DEMO_URL}
              className="flex items-center gap-2 rounded-xl bg-[#1f3b5a] px-6 py-3 text-[15px] font-semibold text-white shadow-[0_4px_0_rgb(0_0_0/0.18)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
            >
              <span className="h-0 w-0 border-y-[6px] border-l-[9px] border-y-transparent border-l-current" />
              Watch the agents work
            </a>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
