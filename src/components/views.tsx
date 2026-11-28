"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useState } from "react";
import { BaseEdge, Handle, Position, ReactFlow, ReactFlowProvider, type Edge, type EdgeProps, type Node, type NodeProps } from "@xyflow/react";
import { ArrowLeft, Check, CheckCircle2, Hash, Loader2, ShieldAlert, ShieldCheck, Sparkles, X } from "lucide-react";
import { AgentAvatar, Dot, StatusChip } from "@/components/bits";
import { api, type Snapshot } from "@/lib/client";
import { ago, cn, inr, inrShort } from "@/lib/format";
import { actionWords, actorWords, ruleWords } from "@/lib/words";

/* ================================================================== board */

export function Board({ snap, onOpen }: { snap: Snapshot; onOpen: (id: string) => void }) {
  const cols = [
    { key: "QUEUED", title: "Queued" },
    { key: "WORKING", title: "Agents working" },
    { key: "NEEDS_YOU", title: "Needs you" },
    { key: "DONE", title: "Done" },
  ];
  return (
    <div className="flex h-full snap-x snap-mandatory gap-3 overflow-x-auto p-3 md:grid md:grid-cols-4 md:gap-4 md:overflow-hidden md:p-5">
      {cols.map((c) => {
        const items = snap.workItems.filter((w) => w.status === c.key);
        return (
          <div key={c.key} className="flex min-h-0 w-[82vw] shrink-0 snap-start flex-col rounded-2xl bg-panel/60 p-3 md:w-auto">
            <div className="mb-3 flex items-center gap-2 px-1 text-sm font-medium">
              {c.title} <span className="text-ink-3">{items.length}</span>
            </div>
            <div className="scroll-thin flex-1 space-y-2 overflow-y-auto">
              {items.map((w) => {
                const a = snap.agents.find((x) => x.id === w.owner);
                return (
                  <button key={w.id} onClick={() => onOpen(w.id)} className="fade-up block w-full rounded-xl border border-line bg-panel p-3 text-left shadow-sm hover:shadow-md">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-ink-3">{w.kindLabel}</span>
                      <StatusChip status={w.status} resolution={w.resolution} />
                    </div>
                    <div className="mt-1.5 text-[13px] font-medium leading-snug">{w.headline ?? w.title}</div>
                    <div className="mt-0.5 truncate text-[12px] text-ink-3">{w.title}</div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-ink-3">
                      <span className="flex items-center gap-1.5">{a && <AgentAvatar role={a.archetype} icon={a.icon} color={a.color} size={16} />}{a?.name ?? ""}</span>
                      {w.impact > 0 && <span className="tabular-nums text-ink-2">{inrShort(w.impact)} at stake</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ================================================================== audit */

export function Audit({ snap, version }: { snap: Snapshot; version: number }) {
  const [data, setData] = useState<{ entries: any[]; chain: any } | null>(null);
  const [tests, setTests] = useState<any[] | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api<any>(`/api/c/${snap.company.id}/audit`).then(setData).catch(() => {});
  }, [snap.company.id, version]);
  const runTests = async () => {
    setBusy(true);
    const r = await api<{ results: any[] }>(`/api/c/${snap.company.id}/guardrail`, {});
    setTests(r.results);
    setBusy(false);
    api<any>(`/api/c/${snap.company.id}/audit`).then(setData);
  };
  return (
    <div className="scroll-thin h-full overflow-y-auto p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-2xl" style={{ fontFamily: "var(--font-display)" }}>Audit trail</h2>
        {data && (
          <span className={cn("flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium", data.chain.ok ? "bg-leaf-soft text-leaf" : "bg-rose-soft text-rose")}>
            {data.chain.ok ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
            {data.chain.ok ? `Tamper-proof · ${data.chain.count} entries verified` : `Tampering detected at entry ${data.chain.brokenAt}`}
          </span>
        )}
        <span className="text-[12px] text-ink-3">Nothing here can be edited or deleted, and each entry is sealed to the one before it.</span>
        <button onClick={runTests} disabled={busy} className="ml-auto flex items-center gap-1.5 rounded-xl border border-line bg-panel px-3 py-2 text-[13px] hover:border-ink-3">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldAlert className="h-4 w-4 text-rose" />} Test the guardrails
        </button>
      </div>
      {tests && (
        <div className="mt-4 grid gap-2 md:grid-cols-3">
          {tests.map((t) => (
            <div key={t.attempt} className="fade-up rounded-xl border border-rose/30 bg-rose-soft/50 p-3 text-[13px]">
              <div className="font-medium">{t.attempt}</div>
              <div className="mt-1 text-[12px] text-rose">{t.outcome}</div>
            </div>
          ))}
        </div>
      )}
      <div className="mt-5 overflow-hidden rounded-2xl border border-line bg-panel">
        <table className="w-full text-[12.5px]">
          <thead className="bg-paper text-left text-[11px] uppercase tracking-wide text-ink-3">
            <tr>
              <th className="px-3 py-2">When</th><th className="px-3 py-2">Who</th><th className="px-3 py-2">What happened</th><th className="px-3 py-2">Result</th>
            </tr>
          </thead>
          <tbody>
            {data?.entries.map((e) => {
              const a = snap.agents.find((x) => x.id === e.actor);
              return (
                <tr key={e.seq} className={cn("border-t border-line", !e.allowed && "bg-rose-soft/40")}>
                  <td className="whitespace-nowrap px-3 py-2 text-ink-3">{ago(e.created_at)}</td>
                  <td className="px-3 py-2">{a?.name ?? actorWords(e.actor, snap.agents, snap.company.controller)}</td>
                  <td className="px-3 py-2">{actionWords(e.action)}</td>
                  <td className="px-3 py-2">{e.allowed ? <span className="text-leaf">Done</span> : <span className="text-rose">Blocked: {e.reason}</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const TOOL_WORDS: Record<string, string> = {
  read_records: "read your records", record_finding: "write up findings", request_approval: "ask you", post_ledger: "book entries",
  send_message: "send letters", hold_payment: "hold payments", propose_policy: "suggest rules", propose_action: "propose fixes", map_source: "map new data",
};

/* ================================================================== rules */

export function Rules({ snap, focus, onChanged }: { snap: Snapshot; focus?: string | null; onChanged: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const decide = async (id: string, approve: boolean) => {
    setBusy(id);
    await api(`/api/c/${snap.company.id}/policies/${id}`, { approve });
    setBusy(null);
    onChanged();
  };
  return (
    <div className="scroll-thin h-full overflow-y-auto p-6">
      <h2 className="text-2xl" style={{ fontFamily: "var(--font-display)" }}>Rulebook</h2>
      <p className="mt-1 max-w-2xl text-sm text-ink-2">The team follows only rules you’ve approved. Some come from your past books, others from notes you left on cases.</p>
      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        {snap.policies.map((p) => (
          <div key={p.id} className={cn("rounded-2xl border bg-panel p-4", p.status === "PROPOSED" ? "border-saffron/60 shadow-[0_0_0_3px_var(--saffron-soft)]" : "border-line", focus === p.id && "ring-2 ring-saffron")}>
            <div className="flex items-center gap-2">
              <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", p.status === "APPROVED" ? "bg-leaf-soft text-leaf" : p.status === "PROPOSED" ? "bg-saffron-soft text-saffron" : "bg-rose-soft text-rose")}>{p.status === "APPROVED" ? "in use" : p.status === "PROPOSED" ? "waiting for you" : "rejected"}</span>
              <span className="text-[11px] text-ink-3">{p.origin === "learned" ? "learned from your notes" : "found in your past books"}</span>
            </div>
            <div className="mt-2 text-[15px] font-semibold">{p.title}</div>
            <div className="mt-1 text-[13px] text-ink-2">{p.description}</div>
            <div className="mt-3 rounded-xl bg-paper p-2.5">
              <div className="mb-1 text-[12px] font-medium text-ink-3">Why</div>
              {p.evidence.map((e: any, i: number) => (
                <div key={i} className="flex gap-2 text-[12px] text-ink-2">
                  {e.period && <span className="text-ink-3">{e.period}</span>}
                  <span>“{e.note}”</span>
                </div>
              ))}
            </div>
            <div className="mt-2 text-[12.5px] text-ink-2">{ruleWords(p.params, inr)}</div>
            {p.status === "PROPOSED" && (
              <div className="mt-3 flex gap-2">
                <button disabled={!!busy} onClick={() => decide(p.id, true)} className="flex items-center gap-1.5 rounded-xl bg-ink px-3 py-1.5 text-[13px] text-white">
                  {busy === p.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-4 w-4" />} Approve rule
                </button>
                <button disabled={!!busy} onClick={() => decide(p.id, false)} className="flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-[13px] text-rose">
                  <X className="h-4 w-4" /> Reject
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ================================================================== agent panel */

export function AgentPanel({ snap, id, onBack, onOpen }: { snap: Snapshot; id: string; onBack: () => void; onOpen: (wi: string) => void }) {
  const a = snap.agents.find((x) => x.id === id);
  if (!a) return null;
  const mine = snap.workItems.filter((w) => w.owner === id);
  return (
    <div className="scroll-thin h-full overflow-y-auto">
      <div className="flex items-center border-b border-line px-5 py-3">
        <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink"><ArrowLeft className="h-4 w-4" /> Back</button>
      </div>
      <div className="flex items-center gap-3 px-5 pt-5">
        <AgentAvatar role={a.archetype} icon={a.icon} color={a.color} size={52} status={a.status} />
        <div>
          <div className="text-lg font-semibold">{a.name}</div>
          <div className="text-sm text-ink-2">{a.role}</div>
        </div>
      </div>
      {a.reason && <div className="mx-5 mt-4 rounded-xl bg-paper px-3.5 py-2.5 text-[13px] text-ink-2"><span className="font-medium text-ink">Why it’s on the team: </span>{a.reason}</div>}
      <div className="mx-5 mt-4">
        <div className="mb-1.5 text-[12px] font-medium text-ink-3">What it’s allowed to do</div>
        <div className="flex flex-wrap gap-1.5">
          {a.tools.map((t) => <span key={t} className="rounded-full border border-line bg-panel px-2.5 py-0.5 text-[12px]">{TOOL_WORDS[t] ?? t.replace(/_/g, " ")}</span>)}
          <span className="rounded-full border border-rose/30 bg-rose-soft px-2.5 py-0.5 text-[12px] text-rose line-through">approve its own work</span>
        </div>
      </div>
      <div className="mx-5 mt-5">
        <div className="mb-1.5 text-[12px] font-medium text-ink-3">Recent work</div>
        {a.cards.map((c) => (
          <button key={c.id} onClick={() => onOpen(c.work_item_id)} className="flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left hover:bg-paper">
            <Dot tone={c.card === "approval" ? "warn" : c.tone} className="mt-1.5" />
            <div className="min-w-0">
              <div className="text-[13px]">{c.title}</div>
              <div className="truncate text-[11.5px] text-ink-3">{c.work_item_id} · {c.wi_title}</div>
            </div>
          </button>
        ))}
        {mine.length > 0 && <div className="mt-3 text-[12px] text-ink-3">Holding {mine.length} case(s) right now.</div>}
      </div>
    </div>
  );
}

/* ================================================================== knowledge graph */

const TYPE_COLOR: Record<string, string> = {
  company: "#1b1a17", department: "#3d3fbf", role: "#c11574", process: "#0f8b8d", vendor: "#b54708", customer: "#2f9e5b", system: "#57534e", policy: "#e8771b", metric: "#7a5af8", source: "#5b6cf0", fact: "#8a857d", agent: "#0f8b8d",
};
const RING: Record<string, number> = { company: 0, department: 1, role: 1, process: 2, policy: 2, metric: 2, fact: 2, vendor: 3, customer: 3, system: 3, source: 3 };

type KGNode = { id: string; type: string; label: string; detail?: string | null; status?: string; agent?: any };

function KGNodeView({ data }: NodeProps<Node<{ n: KGNode; fresh?: boolean }>>) {
  const n = data.n;
  if (n.type === "agent")
    return (
      <div className="flex items-center gap-1.5 rounded-full border border-line bg-panel py-1 pl-1 pr-2.5 shadow-sm">
        <Handle type="target" position={Position.Top} style={{ opacity: 0 }} />
        <Handle type="source" position={Position.Bottom} style={{ opacity: 0 }} />
        <AgentAvatar role={n.agent.archetype} icon={n.agent.icon} color={n.agent.color} size={22} />
        <span className="text-[11px] font-medium">{n.label}</span>
      </div>
    );
  const c = TYPE_COLOR[n.type] ?? "#57534e";
  return (
    <div className={cn("max-w-[190px] rounded-xl border bg-panel px-3 py-1.5 shadow-sm", data.fresh && "pop-in", n.status === "inferred" && "border-dashed")} style={{ borderColor: n.status === "inferred" ? c : "var(--line)" }} title={n.detail ?? ""}>
      <Handle type="target" position={Position.Top} style={{ opacity: 0 }} />
      <Handle type="source" position={Position.Bottom} style={{ opacity: 0 }} />
      <div className="flex items-center gap-1.5">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: c }} />
        <span className="font-mono text-[9px] uppercase tracking-wide text-ink-3">{n.type}{n.status === "inferred" ? " · inferred" : ""}</span>
      </div>
      <div className={cn("text-[12px] font-medium leading-snug", n.type === "company" && "text-[14px]")}>{n.label}</div>
    </div>
  );
}

function KGEdge({ id, sourceX, sourceY, targetX, targetY, data }: EdgeProps<Edge<{ agent?: boolean }>>) {
  return <BaseEdge id={id} path={`M ${sourceX} ${sourceY} L ${targetX} ${targetY}`} style={{ stroke: data?.agent ? "var(--teal)" : "var(--line-2)", strokeWidth: data?.agent ? 1.5 : 1, strokeDasharray: data?.agent ? "4 4" : undefined }} />;
}

const AGENT_PROCESS: Record<string, RegExp> = {
  compute_auditor: /gpu|compute/i,
  revenue_assurance: /api|billing|revenue/i,
  tax_compliance: /gst|tds|tax/i,
  procurement_auditor: /milk|procure/i,
  trade_scheme: /scheme|trade/i,
  logistics_auditor: /freight|logistic|cold/i,
  ap_matcher: /payable|packag|purchase|ap\b/i,
  contract_analyst: /contract|subsidy|gpu|api/i,
  steward: /.^/,
  liaison: /.^/,
  controls_lead: /.^/,
  credit_controller: /credit|receiv|scheme/i,
};

export function layoutKG(nodes: KGNode[], edges: { src: string; dst: string; label: string }[], agents: any[] = [], showAgents = true) {
  const byRing = new Map<number, KGNode[]>();
  nodes.forEach((n) => {
    const r = RING[n.type] ?? 2;
    byRing.set(r, [...(byRing.get(r) ?? []), n]);
  });
  const radius = [0, 210, 400, 600];
  const out: Node[] = [];
  byRing.forEach((list, r) => {
    list.forEach((n, i) => {
      const a = -Math.PI / 2 + (i / list.length) * Math.PI * 2 + r * 0.35;
      out.push({ id: n.id, type: "kg", position: { x: Math.cos(a) * radius[r] * 1.25, y: Math.sin(a) * radius[r] }, data: { n } });
    });
  });
  const es: Edge[] = edges.filter((e) => out.find((n) => n.id === e.src) && out.find((n) => n.id === e.dst)).map((e) => ({ id: `${e.src}-${e.dst}-${e.label}`, source: e.src, target: e.dst, type: "kg" }));
  if (showAgents) {
    const procs = out.filter((n) => (n.data as any).n.type === "process");
    const perProc = new Map<string, number>();
    agents.forEach((ag) => {
      const targets = procs.filter((p) => AGENT_PROCESS[ag.archetype]?.test((p.data as any).n.label));
      if (!targets.length) return;
      const k = perProc.get(targets[0].id) ?? 0;
      perProc.set(targets[0].id, k + 1);
      const t0 = targets[0].position;
      const ang = Math.atan2(t0.y, t0.x) + 0.45 + k * 0.55;
      out.push({ id: `agent-${ag.id}`, type: "kg", position: { x: t0.x + Math.cos(ang) * 170, y: t0.y + Math.sin(ang) * 120 }, data: { n: { id: ag.id, type: "agent", label: ag.name, agent: ag } } });
      targets.forEach((t) => es.push({ id: `ag-${ag.id}-${t.id}`, source: `agent-${ag.id}`, target: t.id, type: "kg", data: { agent: true } }));
    });
  }
  return { nodes: out, edges: es };
}

export const kgNodeTypes = { kg: KGNodeView };
export const kgEdgeTypes = { kg: KGEdge };

export function KnowledgeGraph({ snap, version }: { snap: Snapshot; version: number }) {
  const [g, setG] = useState<{ nodes: KGNode[]; edges: any[] } | null>(null);
  const [showAgents, setShowAgents] = useState(true);
  const load = useCallback(() => api<any>(`/api/c/${snap.company.id}/graph`).then(setG), [snap.company.id]);
  useEffect(() => {
    load();
  }, [load, version]);
  const laid = useMemo(() => (g ? layoutKG(g.nodes, g.edges, snap.agents, showAgents) : null), [g, snap.agents, showAgents]);
  if (!laid) return <div className="grid h-full place-items-center"><Loader2 className="h-5 w-5 animate-spin text-ink-3" /></div>;
  return (
    <div className="relative h-full canvas-bg">
      <ReactFlowProvider>
        <ReactFlow nodes={laid.nodes} edges={laid.edges} nodeTypes={kgNodeTypes} edgeTypes={kgEdgeTypes} nodeOrigin={[0.5, 0.5]} fitView minZoom={0.2} proOptions={{ hideAttribution: true }} />
      </ReactFlowProvider>
      <div className="absolute left-3 right-3 top-3 rounded-2xl border border-line bg-panel/95 p-3 text-[12px] shadow-sm md:left-5 md:right-auto md:top-4">
        <div className="mb-1 font-medium">Company knowledge graph</div>
        <div className="text-ink-3">{g!.nodes.length} entities · {g!.edges.length} relations</div>
        <div className="mt-2 hidden grid-cols-2 gap-x-3 gap-y-1 md:grid">
          {Object.entries(TYPE_COLOR).filter(([t]) => g!.nodes.some((n) => n.type === t) || (t === "agent" && showAgents)).map(([t, c]) => (
            <span key={t} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: c }} />{t}</span>
          ))}
        </div>
        <label className="mt-2 flex items-center gap-1.5 text-ink-2"><input type="checkbox" checked={showAgents} onChange={(e) => setShowAgents(e.target.checked)} /> Overlay agents on what they own</label>
      </div>
    </div>
  );
}

/* ================================================================== simulate */

export function SimulateDialog({ snap, onClose }: { snap: Snapshot; onClose: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const run = async (body: any, key: string) => {
    setBusy(key);
    setMsg(null);
    try {
      const r = await api<{ created: number }>(`/api/c/${snap.company.id}/simulate`, body);
      setMsg(r.created ? `Opened ${r.created} case(s). Watch the canvas.` : "Records added; no new case needed.");
      setTimeout(onClose, 900);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/30 p-4" onClick={onClose}>
      <div className="pop-in w-full max-w-lg rounded-2xl bg-panel p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Simulate an event</h3>
          <button onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        <p className="mt-1 text-[13px] text-ink-2">New records arrive like they would from a live source. Agents pick them up on their own.</p>
        <div className="mt-4 space-y-2">
          {snap.scenarios.map((s) => (
            <button key={s.id} disabled={!!busy} onClick={() => run({ scenarioId: s.id }, s.id)} className="flex w-full items-start gap-3 rounded-xl border border-line p-3 text-left hover:border-ink-3">
              {busy === s.id ? <Loader2 className="mt-0.5 h-4 w-4 animate-spin" /> : <Sparkles className="mt-0.5 h-4 w-4 text-saffron" />}
              <div>
                <div className="text-[13.5px] font-medium">{s.title}</div>
                <div className="text-[12px] text-ink-3">{s.description}</div>
              </div>
            </button>
          ))}
        </div>
        <div className="mt-4">
          <div className="mb-1 text-[12px] text-ink-3">Or describe your own (uses NVIDIA NIM to build the records)</div>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="e.g. E2E billed 200 hours for node e2e-h200-09 at ₹9,800/h but our cluster shows it ran 150 hours" className="w-full resize-none rounded-xl border border-line px-3 py-2 text-[13px] outline-none focus:border-ink-3" />
          <button disabled={!text.trim() || !!busy} onClick={() => run({ text }, "text")} className="mt-2 flex items-center gap-1.5 rounded-xl bg-ink px-3.5 py-2 text-[13px] text-white disabled:opacity-40">
            {busy === "text" && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Send to agents
          </button>
        </div>
        {msg && <div className="mt-3 flex items-center gap-1.5 text-[13px] text-ink-2"><CheckCircle2 className="h-4 w-4 text-leaf" />{msg}</div>}
      </div>
    </div>
  );
}

export { Hash, inr };
