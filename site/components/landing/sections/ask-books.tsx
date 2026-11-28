"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { PixelDots, Skeleton } from "@/components/ui/loaders";
import { Reveal } from "@/components/ui/reveal";
import { SectionHeading } from "@/components/ui/section-heading";
import { Tooltip } from "@/components/ui/tooltip";
import { useInView } from "@/components/ui/use-in-view";
import { APP_URL } from "../crew";
import { Sprite } from "../sprite";

// Answers from the live demos' Controls Lead. Every number is simulated.
const COMPANIES = {
  sarvam: {
    name: "Sarvam AI",
    slug: "sarvam",
    qa: [
      ["What's our runway?", "Cash of ₹110.61 crore lasts about 129 months at the average free cash flow burn of −₹85.69 lakh per month over the last three months."],
      ["What is our MoM profit?", "Net profit improved by ₹35.20 lakh (+24.6%) month-over-month, from ₹1.43 crore in Oct 2026 to ₹1.78 crore in Nov 2026 (month to date). EBITDA rose ₹36.00 lakh (+33.3%)."],
      ["Are we over budget anywhere?", "Yes. The biggest overruns this year are data labelling (₹47.55 lakh, +13.6%), marketing & events (₹33.43 lakh, +17.6%) and legal fees (₹29.72 lakh, +25%)."],
      ["Who owes us the most?", "Meridian Bank owes the most at ₹4.50 crore, with ₹67.50 lakh overdue beyond 60 days. State e-Governance Mission is second at ₹3.27 crore."],
      ["Inference cost per million tokens?", "Nov 2026 (month to date): ₹4.65 per million tokens."],
    ],
  },
  amul: {
    name: "Amul",
    slug: "amul",
    qa: [
      ["How much milk did we procure?", "Nov 2026 (month to date): 391.5 lakh litres procured (13.98 lakh litres a day) at an average price of ₹47.00 per litre."],
      ["Is freight over budget?", "Yes. Cold-chain freight is ₹4.47 crore (+6.4%) over budget year-to-date, at ₹74.50 crore actual versus ₹70.03 crore budget."],
      ["Which vendors do we owe the most?", "Village dairy societies (about 1,200) at ₹61.67 crore, all within 0–30 days. Next is Gujarat Polyfilms (packaging) at ₹6.00 crore."],
      ["Ice cream's share of revenue?", "Ice cream's revenue share peaked at 18% in May 2026 and is now 7% in Nov 2026 (month to date)."],
      ["Debt and interest cover?", "Borrowings are ₹350.00 crore and interest cover is 4.9x."],
    ],
  },
} as const;

type Key = keyof typeof COMPANIES;
type Message = { id: number; q: string; a: string | null; custom?: boolean };

// Reveals an answer a few characters at a time, like it's being written.
function Typed({ text, onDone }: { text: string; onDone: () => void }) {
  const [n, setN] = useState(0);
  const done = useRef(onDone);

  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let i = reduced ? text.length : 0;
    const id = window.setInterval(() => {
      i = Math.min(text.length, i + 3);
      setN(i);
      if (i >= text.length) {
        window.clearInterval(id);
        done.current();
      }
    }, 16);
    return () => window.clearInterval(id);
  }, [text]);

  return (
    <>
      {text.slice(0, n)}
      {n < text.length && <span className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[2px] animate-pulse bg-[#1f3b5a]" />}
    </>
  );
}

export function AskBooks() {
  const [company, setCompany] = useState<Key>("sarvam");
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const nextId = useRef(0);
  const timer = useRef(0);
  const thread = useRef<HTMLDivElement>(null);
  const [sectionRef, inView] = useInView<HTMLDivElement>({ threshold: 0.4 });
  const started = useRef(false);

  const ask = (q: string, a: string, custom = false) => {
    if (busy) return;
    const id = ++nextId.current;
    setBusy(true);
    setMessages((m) => [...m, { id, q, a: null, custom }]);
    // "Thinking" before the answer starts writing.
    timer.current = window.setTimeout(() => {
      setMessages((m) => m.map((msg) => (msg.id === id ? { ...msg, a } : msg)));
    }, 1100);
  };

  // Ask the first question on its own when the section scrolls into view.
  useEffect(() => {
    if (!inView || started.current) return;
    started.current = true;
    const [q, a] = COMPANIES.sarvam.qa[0];
    const t = window.setTimeout(() => ask(q, a), 400);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Keep the newest message in view, scrolling only the thread.
  useEffect(() => {
    const el = thread.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const switchTo = (key: Key) => {
    if (key === company) return;
    window.clearTimeout(timer.current);
    setBusy(false);
    setMessages([]);
    setCompany(key);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = draft.trim();
    if (!q) return;
    setDraft("");
    ask(q, `I can only answer from the sample questions here. Ask me anything about ${COMPANIES[company].name}'s books in the live demo.`, true);
  };

  const c = COMPANIES[company];
  const asked = new Set(messages.map((m) => m.q));

  return (
    <section id="ask" className="scroll-mt-24 bg-[#eef7fc] py-24 sm:py-28">
      <div ref={sectionRef} className="mx-auto grid max-w-[1040px] grid-cols-1 items-start gap-12 px-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="lg:sticky lg:top-28">
          <SectionHeading eyebrow="Ask your books" title="Ask anything. Get the number." align="left">
            The Controls Lead answers in plain words, straight from your ledgers: runway, margins, who owes you, what&apos;s
            over budget.
          </SectionHeading>
          <Reveal delay={120} className="mt-8">
            <p className="text-[13px] font-semibold text-[#1f3b5a]/50">Try a question</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {c.qa.map(([q, a]) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => ask(q, a)}
                  disabled={busy}
                  className={`rounded-xl border-2 px-3 py-2 text-left text-[14px] font-semibold transition duration-200 disabled:cursor-not-allowed ${
                    asked.has(q)
                      ? "border-transparent bg-[#1f3b5a]/5 text-[#1f3b5a]/45"
                      : "border-white bg-white text-[#1f3b5a] shadow-[0_3px_0_rgb(31_59_90/0.08)] hover:-translate-y-0.5 disabled:opacity-60 disabled:hover:translate-y-0"
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </Reveal>
        </div>

        <Reveal delay={100}>
          <div className="flex h-[520px] flex-col rounded-[22px] border-4 border-white bg-[#fbfdff] shadow-[0_6px_0_rgb(31_59_90/0.12)] ring-1 ring-[#1f3b5a]/10">
            <div className="flex items-center justify-between gap-3 border-b-2 border-[#1f3b5a]/6 px-4 py-3">
              {/* Company switcher with a sliding highlight. */}
              <div role="tablist" aria-label="Demo company" className="relative grid grid-cols-2 rounded-xl bg-[#1f3b5a]/6 p-1">
                <span
                  aria-hidden
                  className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-[0_2px_0_rgb(31_59_90/0.1)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
                  style={{ transform: company === "amul" ? "translateX(100%)" : "none" }}
                />
                {(Object.keys(COMPANIES) as Key[]).map((k) => (
                  <button
                    key={k}
                    role="tab"
                    type="button"
                    aria-selected={company === k}
                    onClick={() => switchTo(k)}
                    className={`relative px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
                      company === k ? "text-[#1f3b5a]" : "text-[#1f3b5a]/50 hover:text-[#1f3b5a]"
                    }`}
                  >
                    {COMPANIES[k].name}
                  </button>
                ))}
              </div>
              <Tooltip label="Ask your own questions in the live demo" side="bottom" align="end">
                <a
                  href={`${APP_URL}/c/${c.slug}`}
                  className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-[#2f7fb0] transition-colors hover:bg-[#e7f4fb]"
                >
                  Open live
                  <span aria-hidden>↗</span>
                </a>
              </Tooltip>
            </div>

            <div ref={thread} className="flex-1 space-y-4 overflow-y-auto px-4 py-5" aria-live="polite">
              {messages.length === 0 && (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                  <Sprite actorId="boa.controls" size={44} />
                  <p className="max-w-[260px] text-[14px] text-[#2c4560]/70">
                    Pick a question and the Controls Lead will look it up in {c.name}&apos;s books.
                  </p>
                </div>
              )}
              {messages.map((m) => (
                <div key={m.id} className="space-y-3">
                  <div className="el-enter ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-[#1f3b5a] px-3.5 py-2 text-[14px] font-medium text-white">
                    {m.q}
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#e7f4fb]">
                      <Sprite actorId="boa.controls" size={22} working={m.a === null} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-semibold text-[#1f3b5a]/50">Controls Lead</p>
                      {m.a === null ? (
                        <div className="mt-1.5 space-y-2">
                          <span className="flex items-center gap-2 text-[13px] font-semibold text-[#2f7fb0]">
                            <PixelDots />
                            Reading the ledgers
                          </span>
                          <Skeleton className="h-3 w-[90%]" />
                          <Skeleton className="h-3 w-[70%]" />
                        </div>
                      ) : (
                        <p className="mt-1 text-[14px] leading-relaxed text-[#1f3b5a]">
                          <Typed text={m.a} onDone={() => setBusy(false)} />
                          {m.custom && (
                            <a
                              href={`${APP_URL}/c/${c.slug}`}
                              className="ml-1 font-semibold text-[#2f7fb0] underline decoration-[#2f7fb0]/30 underline-offset-4 hover:decoration-[#2f7fb0]"
                            >
                              Open it
                            </a>
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={submit} className="flex gap-2 border-t-2 border-[#1f3b5a]/6 p-3">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask about your books"
                aria-label="Ask about your books"
                className="min-w-0 flex-1 rounded-xl border-2 border-[#1f3b5a]/10 bg-white px-4 py-2.5 text-[15px] text-[#1f3b5a] outline-none placeholder:text-[#1f3b5a]/35 focus:border-[#45b4ee]"
              />
              <button
                type="submit"
                disabled={busy || !draft.trim()}
                aria-label="Send"
                className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#1f3b5a] text-white shadow-[0_3px_0_rgb(0_0_0/0.18)] transition hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:bg-[#1f3b5a]/25 disabled:shadow-none disabled:hover:translate-y-0"
              >
                <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" />
                </svg>
              </button>
            </form>
          </div>
          <p className="mt-3 text-center text-[12px] text-[#1f3b5a]/45">
            Simulated scenarios. Not affiliated with Sarvam AI or Amul; every number is made up.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
