"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, ChevronDown, ChevronRight, CircleDashed, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { AgentAvatar, Dot } from "@/components/bits";
import { api, greeting, useNow, type Snapshot } from "@/lib/client";
import { cn, inr, inrShort } from "@/lib/format";

type Msg = { role: string; author?: string; content: string };

export function Sidebar({ snap, onOpen, onRule }: { snap: Snapshot; onOpen: (id: string) => void; onRule: (id: string) => void }) {
  const [showDone, setShowDone] = useState(false);
  const now = useNow(1000);
  const [showAuto, setShowAuto] = useState(true);
  const p = snap.company.profile;
  const needs = snap.approvals;
  const proposed = snap.policies.filter((x) => x.status === "PROPOSED");
  const working = snap.workItems.filter((w) => w.status === "WORKING" || w.status === "QUEUED");
  const done = snap.workItems.filter((w) => w.status === "DONE");
  const minutes = Math.max(1, Math.round((needs.length + proposed.length) * 0.6));
  const agentOf = (id: string | null) => snap.agents.find((a) => a.id === id);

  return (
    <div className="flex h-full flex-col">
      <div className="h-2 shrink-0" style={{ background: "linear-gradient(90deg, var(--saffron), #f4b860 35%, var(--teal) 70%, var(--indigo))" }} />
      <div className="scroll-thin flex-1 overflow-y-auto px-6 pb-4 pt-6">
        <h1 className="text-[28px] leading-tight" style={{ fontFamily: "var(--font-display)" }}>
          {greeting()}{snap.company.controller && snap.company.controller !== "You" ? `, ${snap.company.controller}` : ""}
        </h1>
        <p className="mt-1 text-sm text-ink-2">
          {needs.length + proposed.length ? `${needs.length + proposed.length} decision${needs.length + proposed.length > 1 ? "s" : ""}, about ${minutes} min` : "Nothing needs you right now"}
          {snap.stats.protected > 0 && <> · <span className="font-medium text-leaf">{inrShort(snap.stats.protected)} recovered</span></>}
        </p>

        {p.metrics && (
          <div className="mt-5 rounded-2xl border border-line bg-panel p-4">
            <div className="mb-3 flex items-baseline justify-between">
              <span className="text-[15px] font-semibold">{p.metricsTitle}</span>
              <span className="text-xs text-ink-3">{p.period}</span>
            </div>
            <div className="space-y-3">
              {p.metrics.map((m: { label: string; value: number; budget: number }) => {
                const pct = Math.min(1.15, m.value / m.budget);
                const over = m.value > m.budget;
                return (
                  <div key={m.label}>
                    <div className="flex justify-between text-[13px]">
                      <span>{m.label}</span>
                      <span className={cn("tabular-nums", over && "text-rose")}>
                        {inrShort(m.value)} <span className="text-ink-3">/ {inrShort(m.budget)}</span>
                      </span>
                    </div>
                    <div className="relative mt-1.5 h-1.5 rounded-full bg-paper">
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct * 100)}%`, background: over ? "var(--rose)" : "var(--leaf)" }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <Section title="Needs you" count={needs.length + proposed.length} accent>
          {needs.map((a) => (
            <Row key={a.id} onClick={() => onOpen(a.work_item_id)}>
              <Dot tone="warn" />
              <span className="flex-1 truncate">{a.proposal?.label ?? "Decision"}: {a.title}</span>
              <span className="tabular-nums text-ink-2">{inrShort(a.impact)}</span>
            </Row>
          ))}
          {proposed.map((pol) => (
            <Row key={pol.id} onClick={() => onRule(pol.id)}>
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-saffron" />
              <span className="flex-1 truncate">New rule: {pol.title}</span>
              <span className="font-mono text-[11px] text-ink-3">{pol.id}</span>
            </Row>
          ))}
          {!needs.length && !proposed.length && <Empty>All clear.</Empty>}
        </Section>

        <Section title="In progress" count={working.length}>
          {working.map((w) => {
            const a = agentOf(w.owner);
            return (
              <Row key={w.id} onClick={() => onOpen(w.id)}>
                {w.status === "WORKING" ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-teal" /> : <CircleDashed className="h-3.5 w-3.5 shrink-0 text-ink-3" />}
                <span className="flex-1 truncate">{w.title}</span>
                {a && <span className="truncate text-[11px] text-ink-3">{a.name}</span>}
              </Row>
            );
          })}
          {!working.length && <Empty>Agents are idle, waiting for new records.</Empty>}
        </Section>

        <Section title="Running on its own" collapsible open={showAuto} onToggle={() => setShowAuto((x) => !x)}>
          {showAuto && (
            <>
              {snap.feeds.map((f) => (
                <Row key={f.id}>
                  <RefreshCw className={cn("h-3.5 w-3.5 shrink-0 text-ink-3", f.position < f.total && "animate-spin [animation-duration:3s]")} />
                  <span className="flex-1 truncate">{f.name}</span>
                  <span className="font-mono text-[11px] text-ink-3">
                    {f.position}/{f.total}
                    {f.position < f.total ? ` · next ${Math.max(0, Math.round((f.next_at - now) / 1000))}s` : " · synced"}
                  </span>
                </Row>
              ))}
              <Row>
                <Dot tone="muted" />
                <span className="flex-1 truncate">GSTR-2B refresh</span>
                <span className="font-mono text-[11px] text-ink-3">daily 06:00</span>
              </Row>
              <Row>
                <Dot tone="muted" />
                <span className="flex-1 truncate">Chase unanswered disputes</span>
                <span className="font-mono text-[11px] text-ink-3">day 7 · day 14</span>
              </Row>
              <Row>
                <Dot tone="muted" />
                <span className="flex-1 truncate">{snap.sources.length} sources · {snap.stats.records.toLocaleString("en-IN")} records</span>
                <span className="font-mono text-[11px] text-ink-3">synced</span>
              </Row>
            </>
          )}
        </Section>

        <Section title="Done" count={done.length} collapsible open={showDone} onToggle={() => setShowDone((x) => !x)}>
          {showDone &&
            done.map((w) => (
              <Row key={w.id} onClick={() => onOpen(w.id)}>
                <Dot tone={w.resolution === "clean" || w.resolution === "accepted" ? "ok" : w.resolution === "rejected" ? "bad" : "ok"} />
                <span className="flex-1 truncate">{w.title}</span>
                <span className="text-[11px] text-ink-3">{w.resolution === "clean" ? "clean" : w.resolution === "accepted" ? "by rule" : w.resolution === "executed" ? inrShort(w.impact) : w.resolution}</span>
              </Row>
            ))}
        </Section>
      </div>
      <Ask companyId={snap.company.id} suggestions={p.asks ?? []} agent={snap.agents.find((a) => a.archetype === "controls_lead")} />
    </div>
  );
}

function Section({ title, count, children, accent, collapsible, open, onToggle }: { title: string; count?: number; children: React.ReactNode; accent?: boolean; collapsible?: boolean; open?: boolean; onToggle?: () => void }) {
  return (
    <div className="mt-6">
      <button className="mb-1.5 flex w-full items-center gap-2 text-left" onClick={onToggle} disabled={!collapsible}>
        <span className={cn("text-[15px] font-medium", accent && count ? "text-saffron" : "text-ink")}>{title}</span>
        {count !== undefined && <span className="text-sm text-ink-3">{count}</span>}
        {collapsible && <span className="ml-auto text-ink-3">{open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</span>}
      </button>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function Row({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={cn("flex items-center gap-2.5 rounded-lg px-2 py-2 text-[13.5px]", onClick && "cursor-pointer hover:bg-paper")}>
      {children}
    </div>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => <div className="px-2 py-1.5 text-[13px] text-ink-3">{children}</div>;

function Ask({ companyId, suggestions, agent, workItemId, placeholder }: { companyId: string; suggestions: string[]; agent?: { icon: string; color: string; name: string }; workItemId?: string; placeholder?: string }) {
  const [q, setQ] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    api<{ messages: Msg[] }>(`/api/c/${companyId}/ask${workItemId ? `?wi=${workItemId}` : ""}`).then((r) => setMsgs(r.messages.filter((m) => m.role !== "outbound"))).catch(() => {});
  }, [companyId, workItemId]);
  useEffect(() => { void end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);
  const send = async (text: string) => {
    if (!text.trim() || busy) return;
    setBusy(true);
    setQ("");
    setMsgs((m) => [...m, { role: "user", content: text }]);
    try {
      const r = await api<{ author: string; answer: string }>(`/api/c/${companyId}/ask`, { question: text, workItemId });
      setMsgs((m) => [...m, { role: "agent", author: r.author, content: r.answer }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: "agent", author: "System", content: (e as Error).message }]);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="shrink-0 border-t border-line bg-panel px-4 pb-4 pt-3">
      {msgs.length > 0 && (
        <div className="scroll-thin mb-3 max-h-56 space-y-2.5 overflow-y-auto pr-1">
          {msgs.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl bg-paper px-3 py-2 text-[13px]">{m.content}</div>
            ) : (
              <div key={i} className="fade-up text-[13px] leading-relaxed">
                <div className="mb-0.5 flex items-center gap-1.5 text-[11px] text-ink-3">
                  {agent && <AgentAvatar icon={agent.icon} color={agent.color} size={16} />} {m.author}
                </div>
                {m.content}
              </div>
            ),
          )}
          {busy && <Loader2 className="h-4 w-4 animate-spin text-ink-3" />}
          <div ref={end} />
        </div>
      )}
      {!msgs.length && suggestions.length > 0 && (
        <div className="mb-2 space-y-0.5">
          {suggestions.map((s) => (
            <button key={s} onClick={() => send(s)} className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[13px] text-ink-2 hover:bg-paper">
              {s} <span className="text-ink-3">↗</span>
            </button>
          ))}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(q);
        }}
        className="flex items-center gap-2 rounded-2xl border border-line bg-paper/50 py-1.5 pl-4 pr-1.5 focus-within:border-ink-3"
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder ?? "Ask about your books"} className="flex-1 bg-transparent text-sm outline-none placeholder:text-ink-3" />
        <button className="grid h-8 w-8 place-items-center rounded-full bg-ink text-white disabled:opacity-30" disabled={!q.trim() || busy} aria-label="Send">
          <ArrowUp className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}

export { Ask };
export const fmtInr = inr;
