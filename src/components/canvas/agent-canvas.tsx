"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BaseEdge, Handle, Position, ReactFlow, ReactFlowProvider, useReactFlow,
  type Edge, type EdgeProps, type Node, type NodeProps,
} from "@xyflow/react";
import { Maximize2, Minus, Plus } from "lucide-react";
import { CARD_LABEL, Dot } from "@/components/bits";
import { Pixel, PixelGroup } from "@/components/pixel";
import { useNow, type AgentView, type LiveHandoff, type Snapshot, type Toast } from "@/lib/client";
import { cn } from "@/lib/format";

const R = 270;
const CARD_W = 158;
const CARD_H = 84;

const hidden = { opacity: 0, left: "50%", top: "50%", transform: "translate(-50%,-50%)", width: 1, height: 1, minWidth: 0, minHeight: 0, border: 0 };
function Center() {
  return (
    <>
      <Handle type="source" position={Position.Top} style={hidden} />
      <Handle type="target" position={Position.Top} style={hidden} />
    </>
  );
}

/* ------------------------------------------------------------------ nodes */

function RingNode({ data }: { data?: unknown }) {
  const { rx = R, ry = R } = (data ?? {}) as { rx?: number; ry?: number };
  return <div className="rounded-full border border-dashed border-line-2 pointer-events-none" style={{ width: rx * 2, height: ry * 2 }} />;
}

type ControllerData = { name: string; needs: number; company: string };
function ControllerNode({ data }: NodeProps<Node<ControllerData>>) {
  return (
    <div className="flex cursor-pointer flex-col items-center gap-1">
      <Center />
      <div className={cn("relative grid h-[84px] w-[84px] place-items-center rounded-full border-2 bg-panel shadow-md", data.needs > 0 ? "border-saffron pulse-saffron" : "border-line")}>
        <Pixel role="you" size={60} mood={data.needs > 0 ? "waiting" : "idle"} />
        {data.needs > 0 && <span className="absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full bg-saffron px-1 text-xs font-semibold text-white">{data.needs}</span>}
      </div>
      <div className="text-center leading-tight">
        <div className="text-[13px] font-semibold">{data.name}</div>
        <div className="text-[11px] text-ink-3">{data.needs ? `${data.needs} waiting for you` : "all clear"}</div>
      </div>
    </div>
  );
}

/** What an employee would say it is doing right now. */
const DOING: Record<string, string> = {
  steward: "Pulling the records",
  compute_auditor: "Checking GPU hours",
  revenue_assurance: "Matching usage to invoices",
  contract_analyst: "Reading the contract",
  tax_compliance: "Checking GST filings",
  ap_matcher: "Matching order, receipt and bill",
  procurement_auditor: "Checking the order",
  trade_scheme: "Checking claims against sales",
  logistics_auditor: "Checking trips and kms",
  credit_controller: "Booking the entry",
  liaison: "Writing the letter",
  controls_lead: "Checking the rulebook",
};
const short = (t: string, n = 34) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

type AgentData = { agent: AgentView; selected: boolean; away: boolean; cheer: boolean };
function AgentNode({ data }: NodeProps<Node<AgentData>>) {
  const a = data.agent;
  const working = a.status === "working" && a.current;
  const statusText = data.cheer ? "case closed!" : a.status === "working" ? "working" : a.status === "waiting" ? "at your desk" : a.status === "queued" ? "up next" : a.done ? `free · ${a.done} done` : "free";
  return (
    <div className={cn("relative flex w-[200px] cursor-pointer flex-col items-center gap-1", data.selected && "scale-105")}>
      <Center />
      {(working || data.cheer) && (
        <div className={cn("bubble fade-up absolute -top-11 max-w-[190px] rounded-xl border border-line px-2.5 py-1 text-center text-[11px] leading-tight shadow-sm", data.cheer ? "bg-leaf-soft text-leaf" : "bg-panel")}>
          {data.cheer ? "Done! 🎉" : (
            <>
              <span className="font-medium">{DOING[a.archetype] ?? "Working"}</span>
              <span className="block truncate text-ink-3">{short(a.current!.title)}</span>
            </>
          )}
        </div>
      )}
      <div className="relative grid h-[72px] w-[72px] place-items-center rounded-[28%] border border-line shadow-sm" style={{ background: `color-mix(in srgb, ${a.color} 13%, var(--panel))` }}>
        {data.away ? (
          <span className="text-[10px] leading-tight text-ink-3">at your<br />desk</span>
        ) : (
          <Pixel role={a.archetype} size={60} mood={data.cheer ? "cheer" : a.status === "working" ? "working" : "idle"} />
        )}
        {a.status === "working" && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-teal" />}
      </div>
      <div className="text-center leading-tight">
        <div className="text-[13px] font-semibold">{a.name}</div>
        <div className={cn("text-[11px] text-ink-3", a.status === "working" && "text-teal", a.status === "waiting" && "text-saffron", data.cheer && "text-leaf")}>{statusText}</div>
      </div>
    </div>
  );
}

/** An employee standing at your seat, holding the request it needs you to sign. */
type VisitorData = { agent: AgentView; label: string };
function VisitorNode({ data }: NodeProps<Node<VisitorData>>) {
  return (
    <div className="pop-in flex cursor-pointer flex-col items-center" title={`${data.agent.name}: ${data.label}`}>
      <Center />
      <div className="bubble mb-1 max-w-[120px] truncate rounded-lg border border-saffron/40 bg-saffron-soft px-1.5 py-0.5 text-[10px] font-medium text-saffron">Needs your OK</div>
      <Pixel role={data.agent.archetype} size={52} mood="waiting" holding="paper" />
    </div>
  );
}

type CardData = { card: AgentView["cards"][number]; fresh: boolean };
function CardNode({ data }: NodeProps<Node<CardData>>) {
  const c = data.card;
  const tone = c.card === "approval" ? "warn" : c.tone;
  return (
    <div
      className={cn("flex cursor-pointer flex-col justify-between rounded-lg border bg-panel p-2 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md", data.fresh && "pop-in", c.card === "approval" ? "border-saffron/50" : c.tone === "bad" ? "border-rose/30" : "border-line")}
      style={{ width: CARD_W, height: CARD_H }}
    >
      <Center />
      <div className="line-clamp-2 text-[11px] font-medium leading-snug">{c.title}</div>
      <div className="line-clamp-1 text-[10px] text-ink-3">{c.wi_title}</div>
      <span className="flex items-center gap-1 text-[10px] text-ink-2">
        <Dot tone={tone} /> {CARD_LABEL[c.card] ?? c.card}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ edges */

function curve(sx: number, sy: number, tx: number, ty: number, pull = 0.45) {
  const mx = (sx + tx) / 2, my = (sy + ty) / 2;
  const cx = mx * pull, cy = my * pull;
  return { path: `M ${sx} ${sy} Q ${cx} ${cy} ${tx} ${ty}`, lx: (sx + 2 * cx + tx) / 4, ly: (sy + 2 * cy + ty) / 4 };
}

type HandoffData = { label?: string; live?: boolean; weight?: number; color?: string; role?: string };
/** Live hand-off: the sender runs along the path carrying a note saying what it passes. */
function HandoffEdge({ id, sourceX, sourceY, targetX, targetY, data }: EdgeProps<Edge<HandoffData>>) {
  const { path } = curve(sourceX, sourceY, targetX, targetY);
  if (!data?.live) return <BaseEdge id={id} path={path} style={{ stroke: "var(--line-2)", strokeWidth: Math.min(4, 1 + (data?.weight ?? 1) * 0.4), opacity: 0.7 }} />;
  const S = 2.4; // sprite scale: 16 units → ~38px
  const label = data.label ?? "";
  const w = Math.max(44, label.length * 6.2 + 14);
  return (
    <>
      <BaseEdge id={id} path={path} style={{ stroke: data.color ?? "var(--teal)", strokeWidth: 2, strokeDasharray: "4 6", opacity: 0.8 }} className="edge-flow" />
      <g>
        <animateMotion dur="2.2s" fill="freeze" path={path} keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines="0.4 0 0.3 1" />
        <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.08;0.85;1" dur="2.6s" fill="freeze" />
        <g transform={`translate(${-8 * S} ${-16 * S + 6})`} className="px-walking">
          <g className="px-body">{data.role && <PixelGroup role={data.role} holding="paper" scale={S} />}</g>
        </g>
        <g transform={`translate(${-w / 2} ${-16 * S - 20})`}>
          <rect width={w} height={18} rx={9} fill="var(--panel)" stroke={data.color ?? "var(--teal)"} strokeWidth={1.2} />
          <text x={w / 2} y={12.5} textAnchor="middle" fontSize={10.5} fill="var(--ink)" fontFamily="var(--font-sans, sans-serif)">{label}</text>
        </g>
      </g>
    </>
  );
}

function SpokeEdge({ id, sourceX, sourceY, targetX, targetY, data }: EdgeProps<Edge<{ waiting?: boolean }>>) {
  const path = `M ${sourceX} ${sourceY} L ${targetX} ${targetY}`;
  return data?.waiting ? (
    <BaseEdge id={id} path={path} style={{ stroke: "var(--saffron)", strokeWidth: 2 }} className="edge-flow" />
  ) : (
    <BaseEdge id={id} path={path} style={{ stroke: "var(--line-2)", strokeWidth: 1, strokeDasharray: "3 5" }} />
  );
}

function TetherEdge({ id, sourceX, sourceY, targetX, targetY }: EdgeProps) {
  return <BaseEdge id={id} path={`M ${sourceX} ${sourceY} L ${targetX} ${targetY}`} style={{ stroke: "var(--line)", strokeWidth: 1 }} />;
}

const nodeTypes = { bound: () => <div style={{ width: 1, height: 1 }} />, ring: RingNode, controller: ControllerNode, agent: AgentNode, card: CardNode, visitor: VisitorNode };
const edgeTypes = { handoff: HandoffEdge, spoke: SpokeEdge, tether: TetherEdge };

/* ------------------------------------------------------------------ layout */

function cardSlots(angle: number, n: number) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const base = { x: dx * (R + 200), y: dy * (R + 160) };
  const horizontal = Math.abs(dy) > 0.82; // top/bottom → a row
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    if (horizontal) out.push({ x: base.x + (i - (n - 1) / 2) * (CARD_W + 10), y: base.y + (dy > 0 ? 20 : -20) });
    else {
      const col = i % 2, row = Math.floor(i / 2);
      const rows = Math.ceil(n / 2);
      out.push({ x: base.x + (dx > 0 ? 1 : -1) * col * (CARD_W + 10), y: base.y + (row - (rows - 1) / 2) * (CARD_H + 10) });
    }
  }
  return out;
}

/** Phone-width layout: no work cards around agents (tap an agent for them), tighter frame. */
function useCompact() {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const on = () => setCompact(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return compact;
}

/** What the runner's note says it is handing over. */
const NOTE: Record<string, string> = { sources: "the records", findings: "my findings", proposal: "a proposal", approved: "your OK", "auto-approved": "rule says go", closed: "closed" };

function Flow({ snap, handoffs, toast, selectedAgent, onAgent, onOpen, onController }: Props) {
  const rf = useReactFlow();
  const compact = useCompact();
  const [seen] = useState(() => new Set<string>());
  const now = useNow(1000);

  // An employee cheers when a case it worked on closes while you're watching.
  const [cheers, setCheers] = useState<Record<string, number>>({});
  const [prevStatus] = useState(() => new Map<string, string>());
  useEffect(() => {
    const won: Record<string, number> = {};
    for (const w of snap.workItems) {
      const before = prevStatus.get(w.id);
      if (before && before !== "DONE" && w.status === "DONE" && w.resolution !== "rejected" && w.resolution !== "blocked") {
        for (const a of snap.agents) if (a.cards.some((c) => c.work_item_id === w.id)) won[a.id] = Date.now() + 2600;
      }
      prevStatus.set(w.id, w.status);
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (Object.keys(won).length) setCheers((c) => ({ ...c, ...won }));
  }, [snap, prevStatus]);

  const { nodes, edges } = useMemo(() => {
    const agents = snap.agents;
    const N = agents.length;
    const rx = compact ? 150 : R;
    const ry = compact ? 260 : R;
    const nodes: Node[] = [
      { id: "ring", type: "ring", position: { x: 0, y: 0 }, data: { rx, ry }, selectable: false, draggable: false, zIndex: -1 },
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy], k) => ({ id: `bound-${k}`, type: "bound", position: compact ? { x: sx * (rx + 85), y: sy * (ry + 60) } : { x: sx * (R + 340), y: sy * (R + 215) }, data: {}, selectable: false, draggable: false })),
      { id: "you", type: "controller", position: { x: 0, y: 0 }, data: { name: snap.company.controller, needs: snap.stats.needsYou, company: snap.company.name }, draggable: false },
    ];
    const edges: Edge[] = [];
    agents.forEach((a, i) => {
      const angle = -Math.PI / 2 + (i / N) * Math.PI * 2;
      const away = a.status === "waiting" && !!a.current;
      nodes.push({ id: a.id, type: "agent", position: { x: Math.cos(angle) * rx, y: Math.sin(angle) * ry }, data: { agent: a, selected: selectedAgent === a.id, away, cheer: (cheers[a.id] ?? 0) > now }, draggable: false });
      if (away) {
        // stands beside your seat, on the side facing its own seat
        const vr = compact ? 0.42 : 0.4;
        nodes.push({ id: `visit-${a.id}`, type: "visitor", position: { x: Math.cos(angle) * rx * vr, y: Math.sin(angle) * ry * vr }, data: { agent: a, label: a.current!.title }, draggable: false, zIndex: 4 });
      }
      edges.push({ id: `spoke-${a.id}`, source: a.id, target: "you", type: "spoke", data: { waiting: a.status === "waiting" }, zIndex: 0 });
      const cards = compact ? [] : a.cards.slice(0, 4);
      cardSlots(angle, cards.length).forEach((p, k) => {
        const c = cards[k];
        const fresh = !seen.has(c.id);
        nodes.push({ id: `card-${c.id}`, type: "card", position: p, data: { card: c, fresh }, draggable: false });
        if (k === 0) edges.push({ id: `tether-${c.id}`, source: a.id, target: `card-${c.id}`, type: "tether", zIndex: -1 });
      });
    });
    const live = handoffs.filter((h) => now - h.at < 5200);
    const liveKeys = new Set(live.map((h) => `${h.from}>${h.to}`));
    for (const l of snap.links) {
      if (liveKeys.has(`${l.from_agent}>${l.to_agent}`)) continue;
      if (!agents.find((a) => a.id === l.from_agent) || !agents.find((a) => a.id === l.to_agent)) continue;
      edges.push({ id: `link-${l.from_agent}-${l.to_agent}`, source: l.from_agent, target: l.to_agent, type: "handoff", data: { weight: l.n }, zIndex: 0 });
    }
    for (const h of live) {
      const color = h.label === "approved" || h.label === "auto-approved" ? "var(--leaf)" : "var(--teal)";
      const sender = agents.find((a) => a.id === h.from);
      edges.push({ id: `live-${h.id}`, source: h.from, target: h.to, type: "handoff", data: { live: true, label: NOTE[h.label] ?? h.label, color, role: sender?.archetype }, zIndex: 5 });
    }
    return { nodes, edges };
  }, [snap, handoffs, selectedAgent, now, seen, compact, cheers]);

  useEffect(() => {
    const t = setTimeout(() => rf.fitView({ padding: compact ? 0.04 : 0.03 }), 60);
    return () => clearTimeout(t);
  }, [compact, rf]);

  useEffect(() => {
    for (const n of nodes) if (n.type === "card") seen.add(n.id.slice(5));
  }, [nodes, seen]);

  const toastAgent = toast ? snap.agents.find((a) => a.id === toast.agentId) : undefined;
  const showToast = toast && now - toast.at < 6000;

  return (
    <div className="relative h-full w-full canvas-bg">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        nodeOrigin={[0.5, 0.5]}
        fitView
        fitViewOptions={{ padding: 0.03 }}
        minZoom={0.25}
        maxZoom={2.5}
        nodesConnectable={false}
        proOptions={{ hideAttribution: true }}
        onNodeClick={(_, n) => {
          if (n.type === "card") onOpen((n.data as CardData).card.work_item_id);
          else if (n.type === "agent") onAgent(n.id);
          else if (n.type === "visitor") onOpen((n.data as VisitorData).agent.current!.workItemId);
          else if (n.type === "controller") onController();
        }}
      />
      <div className="absolute left-4 right-4 top-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-2 md:left-5 md:top-4">
        <span className="whitespace-nowrap font-medium text-ink">{snap.company.name}</span>
        <span className="text-ink-3">·</span>
        <span className="whitespace-nowrap">{snap.agents.length} agents</span>
        {snap.company.simulated && (
          <span className="rounded-full border border-line bg-panel px-2 py-0.5 text-[11px] text-ink-3" title={snap.company.profile.disclaimer}>
            <span className="md:hidden">Simulated · not affiliated</span>
            <span className="hidden md:inline">{snap.company.profile.disclaimer ?? "Simulated data"}</span>
          </span>
        )}
        {compact && <span className="w-full text-[11px] text-ink-3">Tap an agent to see its work</span>}
      </div>
      <div className="absolute bottom-5 left-5 hidden items-center md:flex gap-1 rounded-full border border-line bg-panel p-1 shadow-sm">
        <button className="grid h-8 w-8 place-items-center rounded-full hover:bg-paper" onClick={() => rf.zoomOut()} aria-label="Zoom out"><Minus className="h-4 w-4" /></button>
        <button className="grid h-8 w-8 place-items-center rounded-full hover:bg-paper" onClick={() => rf.fitView({ padding: 0.08, duration: 400 })} aria-label="Fit"><Maximize2 className="h-4 w-4" /></button>
        <button className="grid h-8 w-8 place-items-center rounded-full hover:bg-paper" onClick={() => rf.zoomIn()} aria-label="Zoom in"><Plus className="h-4 w-4" /></button>
      </div>
      <div className="absolute bottom-4 left-1/2 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 md:bottom-5">
        {showToast && (
          <button key={toast!.at} onClick={() => toast!.workItemId && onOpen(toast!.workItemId)} className="fade-up flex items-center gap-3 rounded-2xl bg-ink px-4 py-2.5 text-white shadow-xl">
            {toastAgent && <Pixel role={toastAgent.archetype} size={28} mood="working" />}
            <span className="truncate text-sm">{toast!.text}</span>
          </button>
        )}
      </div>
    </div>
  );
}

type Props = {
  snap: Snapshot;
  handoffs: LiveHandoff[];
  toast: Toast | null;
  selectedAgent: string | null;
  onAgent: (id: string) => void;
  onOpen: (workItemId: string) => void;
  onController: () => void;
};

export function AgentCanvas(props: Props) {
  return (
    <ReactFlowProvider>
      <Flow {...props} />
    </ReactFlowProvider>
  );
}
