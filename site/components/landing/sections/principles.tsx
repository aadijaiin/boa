import { Reveal } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";
import { AGENT_NAMES } from "../crew";
import { Sprite } from "../sprite";

const PRINCIPLES = [
  {
    agent: "boa.data",
    title: "Learns your company",
    body: "Hand over files, sheets or a database. A short interview fills the gaps and builds a knowledge graph of who you pay, who pays you and who approves what.",
    tint: "#e7f4fb",
  },
  {
    agent: "boa.contract",
    title: "Explains every call",
    body: "Each finding shows which sources disagree, which one it trusted and why, and the clause or rule behind it.",
    tint: "#e9f5dc",
  },
  {
    agent: "you",
    title: "Asks before it acts",
    body: "Agents can’t approve, and can’t act above limits. You approve, reject or say “yes, but…”. The gateway enforces it in code, and every attempt is logged.",
    tint: "#fdf3d8",
  },
  {
    agent: "boa.controls",
    title: "Gets better on its own",
    body: "Your corrections become precedents, and precedents become rules you approve. A call from March changes what happens in November.",
    tint: "#f3ecfb",
  },
];

export function Principles() {
  return (
    <section id="why" className="mx-auto max-w-[1040px] scroll-mt-24 px-6 pb-24 sm:pb-28">
      <SectionHeading eyebrow="Why boa" title="A finance team you can trust with the books">
        Every decision comes with its evidence, and anything that matters waits for your OK.
      </SectionHeading>
      <div className="mt-14 grid gap-3 sm:grid-cols-2">
        {PRINCIPLES.map((p, i) => (
          <Reveal key={p.title} delay={(i % 2) * 120}>
            <div className="group flex h-full gap-5 rounded-2xl border-2 border-white bg-white/70 p-6 shadow-[0_4px_0_rgb(31_59_90/0.08)] transition duration-200 hover:-translate-y-1 hover:bg-white">
              <span
                className="flex size-16 shrink-0 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:-rotate-3"
                style={{ backgroundColor: p.tint }}
              >
                <span className="crew-hop">
                  <Sprite actorId={p.agent} size={44} />
                </span>
              </span>
              <div>
                <h3 className="text-[19px] leading-tight font-semibold tracking-[-0.02em] text-[#1f3b5a]">{p.title}</h3>
                <p className="mt-2 text-[15px] leading-[1.65] text-[#2c4560]/85">{p.body}</p>
                <p className="mt-3 text-[12px] font-semibold text-[#2f7fb0]">{AGENT_NAMES[p.agent]}</p>
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
