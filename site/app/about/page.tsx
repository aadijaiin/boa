import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AGENTS, APP_URL, ONBOARD_URL } from "@/components/landing/crew";
import { MeadowScene } from "@/components/landing/meadow";
import { Cta } from "@/components/landing/sections/cta";
import { SiteFooter } from "@/components/landing/site-footer";
import { Sprite } from "@/components/landing/sprite";
import { LogoMark } from "@/components/ui/logo";
import { SkeletonImage } from "@/components/ui/skeleton-image";

export const metadata: Metadata = {
  title: "About · boa",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-16 first:mt-0">
      <h2 className="text-[30px] leading-tight font-semibold tracking-[-0.03em] text-[#1f3b5a] sm:text-[36px]">
        {title}
      </h2>
      <div className="mt-4 space-y-4 text-[17px] leading-[1.7] text-[#2c4560]">{children}</div>
    </section>
  );
}

function Shot({ src, alt, caption }: { src: string; alt: string; caption: string }) {
  return (
    <figure className="!my-10">
      <SkeletonImage
        src={src}
        alt={alt}
        width={2160}
        height={1350}
        className="w-full rounded-2xl border-4 border-white bg-white shadow-[0_6px_0_rgb(31_59_90/0.14)] ring-1 ring-[#1f3b5a]/10"
      />
      <figcaption className="mt-3 text-center text-[14px] leading-relaxed text-[#1f3b5a]/60">{caption}</figcaption>
    </figure>
  );
}

const link = "font-semibold text-[#2f7fb0] underline decoration-[#2f7fb0]/30 underline-offset-4 transition-colors hover:decoration-[#2f7fb0]";

export default function AboutPage() {
  return (
    <div className="min-h-dvh bg-[#fbf8ef]">
      <header className="relative h-[clamp(300px,30vw,520px)] overflow-hidden bg-[#45b4ee]">
        <div
          className="absolute bottom-0 left-1/2 aspect-video w-[max(100%,760px)]"
          style={{ transform: "translate(-50%, 38%)" }}
        >
          <MeadowScene />
          <div className="absolute inset-x-0 bottom-[65.6%] px-6 pb-[0.4%] text-center">
            <h1 className="text-[52px] leading-[0.9] font-semibold tracking-[-0.04em] text-white sm:text-[80px]">
              About boa
            </h1>
          </div>
        </div>
        <nav className="absolute inset-x-0 top-0 z-10 px-6 py-5">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-[24px] leading-none font-semibold tracking-[-0.03em] text-white"
          >
            <LogoMark size={22} />
            boa
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-[760px] px-6 py-16 sm:py-20">
        <Section title="The problem">
          <p>
            Bills, claims and contracts live in different systems, and nobody has time to check every line against the
            others. So when a GPU provider bills past shutdown, a supplier sends the same bill twice, or a transporter
            bills for trips that never ran, the company usually pays.
          </p>
        </Section>

        <Section title="What boa does">
          <p>
            boa is an autonomous finance team for any company. Agents read your records, interview you briefly and hire
            themselves into the seats you need. They reconcile, dispute and recover money on their own. Every decision
            comes with its evidence, and anything that matters waits for your OK.
          </p>
          <Shot
            src="/boa/amul.jpg"
            alt="The boa canvas for the Amul demo, with eight agents around the controller"
            caption="The canvas. You sit in the middle, the agents sit around you, and their findings show up as cards while they work."
          />
        </Section>

        <Section title="It learns your company">
          <p>
            Hand over files, sheets or a database. A short interview fills the gaps and builds a knowledge graph of who
            you pay, who pays you and who approves what. Departments, processes, systems, vendors and past judgement
            calls all end up on the map.
          </p>
          <Shot
            src="/boa/amul-knowledge-graph.jpg"
            alt="The company knowledge graph for the Amul demo"
            caption="24 entities and 23 relations, with each agent overlaid on what it owns."
          />
        </Section>

        <Section title="Meet the board">
          <p>Each seat has one job and only the tools that job needs. A company gets the seats it needs, not all nine.</p>
          <ul className="!mt-8 grid gap-3 sm:grid-cols-2">
            {AGENTS.map((agent) => (
              <li
                key={agent.id}
                className="flex items-center gap-4 rounded-2xl border-2 border-white bg-white/70 p-4 shadow-[0_4px_0_rgb(31_59_90/0.08)]"
              >
                <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-[#e7f4fb]">
                  <Sprite actorId={agent.id} size={40} />
                </span>
                <span>
                  <span className="block text-[16px] font-semibold text-[#1f3b5a]">{agent.name}</span>
                  <span className="block text-[14px] leading-snug text-[#2c4560]/80">{agent.job}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="!mt-6">
            A Controls Lead and a Vendor Liaison work alongside them. Then there&apos;s you. Every approval is yours.
          </p>
        </Section>

        <Section title="You make the calls">
          <p>
            Agents can&apos;t approve, and can&apos;t act above limits. You approve, reject or say “yes, but…”, and they
            rework the plan. The gateway enforces it in code, and every attempt is logged.
          </p>
          <p>
            Your corrections become precedents, and precedents become rules you approve. A call from March changes what
            happens in November.
          </p>
          <Shot
            src="/boa/amul-rulebook.jpg"
            alt="The rulebook, with a rule found in past books"
            caption="The team follows only rules you've approved. Some come from your past books, others from notes you left on cases."
          />
        </Section>

        <Section title="Every step is on the record">
          <p>
            Each finding shows which sources disagree, which one it trusted and why, and the clause or rule behind it.
            Every action lands in an audit trail that nothing can edit or delete, with each entry sealed to the one
            before it.
          </p>
          <Shot
            src="/boa/amul-audit-trail.jpg"
            alt="The tamper-proof audit trail"
            caption="Who did what, when, and what happened. 25 entries, all verified."
          />
        </Section>

        <Section title="Try it yourself">
          <p>
            Two demo companies run live:{" "}
            <a href={`${APP_URL}/c/sarvam`} className={link}>
              Sarvam AI
            </a>
            , a sovereign AI lab, and{" "}
            <a href={`${APP_URL}/c/amul`} className={link}>
              Amul
            </a>
            , a dairy cooperative. All records are made up, and boa isn&apos;t affiliated with either company. Or{" "}
            <a href={ONBOARD_URL} className={link}>
              onboard your own
            </a>{" "}
            and watch the team hire itself.
          </p>
          <Shot
            src="/boa/onboard.jpg"
            alt="The boa onboarding screen"
            caption="Tell us who you are. We'll figure out the rest."
          />
        </Section>
      </main>

      <Cta title="See it work" body="Watch the agents work a live demo, or onboard your company." />
      <SiteFooter />
    </div>
  );
}
