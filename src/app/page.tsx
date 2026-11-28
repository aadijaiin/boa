import Link from "next/link";
import { ArrowRight, BookCheck, Eye, Hand, Network } from "lucide-react";
import { Logo } from "@/components/bits";
import { companies, boot } from "@/server/queries";
import { ARCHETYPES } from "@/server/archetypes";

export const dynamic = "force-dynamic";

const PILLARS = [
  { icon: Network, title: "Learns your company", text: "Hand over files, sheets or a database. A short interview fills the gaps and builds a knowledge graph of who you pay, who pays you and who approves what." },
  { icon: Eye, title: "Explains every call", text: "Each finding shows which sources disagree, which one it trusted and why, and the clause or rule behind it." },
  { icon: Hand, title: "Asks before it acts", text: "Agents can’t approve, and can’t act above limits. You approve, reject or say “yes, but…”. The gateway enforces it in code, and every attempt is logged." },
  { icon: BookCheck, title: "Gets better on its own", text: "Your corrections become precedents, and precedents become rules you approve. A call from March changes what happens in November." },
];

export default async function Home() {
  await boot();
  const list = await companies();
  const demos = list.filter((c) => c.id === "sarvam" || c.id === "amul");
  const yours = list.filter((c) => c.id !== "sarvam" && c.id !== "amul" && c.onboarded);
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <Link href="/onboard" className="rounded-xl bg-ink px-4 py-2 text-sm font-medium text-white">Onboard your company</Link>
      </header>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-6 pb-16 pt-10 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3 py-1 text-[12px] text-ink-2">
            <span className="h-1.5 w-1.5 rounded-full bg-saffron" /> boa · a board of agents
          </div>
          <h1 className="text-[56px] leading-[1.02] tracking-tight" style={{ fontFamily: "var(--font-display)" }}>
            An autonomous finance team<br />for <em>any</em> company.
          </h1>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-ink-2">
            Agents read your records, interview you briefly and hire themselves into the seats you need. They reconcile, dispute and recover money on their own. Every decision comes with its evidence, and anything that matters waits for your OK.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/c/sarvam" className="flex items-center gap-2 rounded-xl bg-ink px-5 py-3 text-sm font-medium text-white">Watch the agents work <ArrowRight className="h-4 w-4" /></Link>
            <Link href="/onboard" className="flex items-center gap-2 rounded-xl border border-line bg-panel px-5 py-3 text-sm font-medium">Onboard a company</Link>
          </div>
        </div>
        <Orbit />
      </section>

      <section className="mx-auto max-w-6xl px-6">
        <div className="mb-3 text-sm font-medium text-ink-2">Live demo companies <span className="text-ink-3">· all records are made up; not affiliated with either company</span></div>
        <div className="grid gap-4 md:grid-cols-2">
          {demos.map((c) => (
            <Link key={c.id} href={`/c/${c.id}`} className="group rounded-3xl border border-line bg-panel p-6 transition hover:shadow-lg">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-2xl" style={{ fontFamily: "var(--font-display)" }}>{c.name}</div>
                  <div className="text-sm text-ink-2">{c.tagline}</div>
                </div>
                <ArrowRight className="h-5 w-5 text-ink-3 transition group-hover:translate-x-1 group-hover:text-ink" />
              </div>
              <div className="mt-4 text-[13.5px] leading-relaxed text-ink-2">
                {c.id === "sarvam"
                  ? "GPU providers bill past shutdown, API usage goes unbilled, and data-labelling vendors file GST late. Seven agents reconcile Yotta, E2E and AWS against cluster logs."
                  : "Village society milk bills checked against lab fat/SNF, distributor scheme claims against DMS sales, and reefer freight against GPS trips. Eight agents, one controller."}
              </div>
              <div className="mt-4 flex gap-4 text-[12px] text-ink-3">
                <span>{c.agents} agents</span>
                <span>{c.open} open cases</span>
              </div>
            </Link>
          ))}
        </div>
        {yours.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {yours.map((c) => (
              <Link key={c.id} href={`/c/${c.id}`} className="rounded-xl border border-line bg-panel px-3 py-2 text-sm hover:border-ink-3">{c.name} · {c.agents} agents</Link>
            ))}
          </div>
        )}
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-6 py-16 md:grid-cols-2 lg:grid-cols-4">
        {PILLARS.map((p) => (
          <div key={p.title} className="rounded-2xl border border-line bg-panel p-5">
            <p.icon className="h-5 w-5 text-saffron" />
            <div className="mt-3 text-[15px] font-semibold">{p.title}</div>
            <div className="mt-1.5 text-[13.5px] leading-relaxed text-ink-2">{p.text}</div>
          </div>
        ))}
      </section>
      <footer className="mx-auto max-w-6xl px-6 pb-10 text-[12px] text-ink-3">
        Built from scratch for a fintech hackathon. Product ideas inspired by MOA (trymoa.work). Sarvam AI and Amul appear as simulated scenarios only.
      </footer>
    </div>
  );
}

function Orbit() {
  const agents = ARCHETYPES.filter((a) => a.id !== "credit_controller").slice(0, 9);
  const R = 150;
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[440px]">
      <svg viewBox="-220 -220 440 440" className="absolute inset-0 h-full w-full">
        <circle r={R} fill="none" stroke="var(--line-2)" strokeDasharray="4 6" />
        <circle r={205} fill="none" stroke="var(--line)" />
        {agents.map((a, i) => {
          const t = -Math.PI / 2 + (i / agents.length) * Math.PI * 2;
          const n = agents[(i + 2) % agents.length];
          const t2 = -Math.PI / 2 + (((i + 2) % agents.length) / agents.length) * Math.PI * 2;
          const p = `M ${Math.cos(t) * R} ${Math.sin(t) * R} Q ${(Math.cos(t) + Math.cos(t2)) * R * 0.2} ${(Math.sin(t) + Math.sin(t2)) * R * 0.2} ${Math.cos(t2) * R} ${Math.sin(t2) * R}`;
          return (
            <g key={a.id}>
              <line x1={0} y1={0} x2={Math.cos(t) * R} y2={Math.sin(t) * R} stroke="var(--line)" />
              {i % 3 === 0 && (
                <>
                  <path d={p} fill="none" stroke={n.color} strokeOpacity="0.35" strokeWidth="1.5" />
                  <circle r="4" fill={a.color}>
                    <animateMotion dur={`${2.4 + i * 0.3}s`} repeatCount="indefinite" path={p} />
                  </circle>
                </>
              )}
            </g>
          );
        })}
      </svg>
      {agents.map((a, i) => {
        const t = -Math.PI / 2 + (i / agents.length) * Math.PI * 2;
        return (
          <div key={a.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${(50 + (Math.cos(t) * R * 100) / 440).toFixed(3)}%`, top: `${(50 + (Math.sin(t) * R * 100) / 440).toFixed(3)}%` }}>
            <div className="h-10 w-10 rounded-[30%] shadow-md" style={{ background: a.color }} title={a.name} />
          </div>
        );
      })}
      <div className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-ink text-2xl text-white shadow-xl" style={{ fontFamily: "var(--font-display)" }}>
        You
      </div>
    </div>
  );
}
