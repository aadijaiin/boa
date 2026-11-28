import { CountUp } from "@/components/ui/count-up";
import { Reveal } from "@/components/ui/reveal";
import { Tooltip } from "@/components/ui/tooltip";

const STATS = [
  { to: 9, suffix: "", label: "seats agents can hire themselves into", tip: "Payables, GST & TDS, contracts, compute, freight and more" },
  { to: 4, suffix: "", label: "steps to onboard a company", tip: "Your company, your records, a short interview, your team" },
  { to: 0, suffix: "", label: "actions taken above the limits you set", tip: "The gateway enforces limits in code and logs every attempt" },
  { to: 100, suffix: "%", label: "of findings shipped with their evidence", tip: "Which sources disagreed, which one it trusted, and why" },
];

export function Stats() {
  return (
    <section className="mx-auto max-w-[1040px] px-6 py-10">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STATS.map((s, i) => (
          <Reveal key={s.label} delay={i * 90}>
            <div className="group h-full rounded-2xl border-2 border-white bg-white/70 p-5 shadow-[0_4px_0_rgb(31_59_90/0.08)] transition-transform duration-200 hover:-translate-y-1">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[36px] leading-none font-semibold tracking-[-0.04em] text-[#1f3b5a] sm:text-[44px]">
                  <CountUp to={s.to} suffix={s.suffix} duration={s.to > 10 ? 1400 : 900} />
                </span>
                <Tooltip label={s.tip} side="top" align="end" wide>
                  <button
                    type="button"
                    aria-label={`More about: ${s.label}`}
                    className="mt-1 flex size-6 items-center justify-center rounded-full bg-[#e7f4fb] text-[12px] font-bold text-[#2f7fb0] transition-colors hover:bg-[#d3ecf9]"
                  >
                    ?
                  </button>
                </Tooltip>
              </div>
              <p className="mt-3 text-[14px] leading-snug text-[#2c4560]/80">{s.label}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
