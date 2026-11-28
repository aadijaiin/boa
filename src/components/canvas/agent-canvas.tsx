"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BaseEdge, EdgeLabelRenderer, Handle, Position, ReactFlow, ReactFlowProvider, useReactFlow,
  type Edge, type EdgeProps, type Node, type NodeProps,
} from "@xyflow/react";
import { Loader2, Maximize2, Minus, Plus } from "lucide-react";
import { AgentAvatar, CARD_LABEL, Dot } from "@/components/bits";
import type { AgentView, LiveHandoff, Snapshot, Toast } from "@/lib/client";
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

function RingNode() {
  return <div className="rounded-full border border-dashed border-line-2 pointer-events-none" style={{ width: R * 2, height: R * 2 }} />;
}

type ControllerData = { name: string; needs: number; company: string };
function ControllerNode({ data }: NodeProps<Node<ControllerData>>) {
  return (
    <div className="flex flex-col items-center gap-1.5 cursor-pointer">
      <Center />
      <div className={cn("relative grid h-[68px] w-[68px] place-items-center rounded-full bg-ink text-white text-2xl shadow-lg", data.needs > 0 && "pulse-saffron")} style={{ fontFamily: "var(--font-display)" }}>
        {data.name.slice(0, 1)}
        {data.needs > 0 && <span className="absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full bg-saffron px-1 text-xs font-semibold text-white">{data.needs}</span>}
      </div>
      <div className="text-center leading-tight">
        <div className="text-[13px] font-semibold">{data.name}</div>
        <div className="font-mono text-[10px] text-ink-3">{data.needs ? `${data.needs} need${data.needs === 1 ? "s" : ""} you` : "controller"}</div>
      </div>
    </div>
  );
}

type AgentData = { agent: AgentView; selected: boolean };
function AgentNode({ data }: NodeProps<Node<AgentData>>) {
  const a = data.agent;
  const statusText = a.status === "working" ? "working" : a.status === "waiting" ? "waiting on you" : a.status === "queued" ? "queued" : "idle";
  return (
    <div className={cn("flex w-[210px] flex-col items-center gap-1.5 cursor-pointer", data.selected && "scale-105")}>
      <Center />
      <AgentAvatar icon={a.icon} color={a.color} size={50} status={a.status} />
      <div className="text-center leading-tight">
        <div className="text-[13px] font-semibold">{a.name}</div>
        <div className="font-mono text-[10px] text-ink-3">
          <span className={cn(a.status === "working" && "text-teal", a.status === "waiting" && "text-saffron")}>{statusText}</span> · {a.done} done
        </div>
      </div>
      {a.current && a.status === "working" && (
        <div className="fade-up flex max-w-[200px] items-center gap-1.5 rounded-full border border-line bg-panel px-2.5 py-1 text-[11px] shadow-sm">
          <Loader2 className="h-3 w-3 shrink-0 animate-spin text-teal" />
          <span className="truncate">{a.current.title}</span>
        </div>
      )}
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
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1 text-[10px] text-ink-2">
          <Dot tone={tone} /> {CARD_LABEL[c.card] ?? c.card}
        </span>
        <span className="font-mono text-[9px] text-ink-3">{c.work_item_id}</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ edges */

function curve(sx: number, sy: number, tx: number, ty: number, pull = 0.45) {
  const mx = (sx + tx) / 2, my = (sy + ty) / 2;
  const cx = mx * pull, cy = my * pull;
  return { path: `M ${sx} ${sy} Q ${cx} ${cy} ${tx} ${ty}`, lx: (sx + 2 * cx + tx) / 4, ly: (sy + 2 * cy + ty) / 4 };
}

type HandoffData = { label?: string; live?: boolean; weight?: number; color?: string };
function HandoffEdge({ id, sourceX, sourceY, targetX, targetY, data }: EdgeProps<Edge<HandoffData>>) {
  const { path, lx, ly } = curve(sourceX, sourceY, targetX, targetY);
  if (!data?.live) return <BaseEdge id={id} path={path} style={{ stroke: "var(--line-2)", strokeWidth: Math.min(4, 1 + (data?.weight ?? 1) * 0.4), opacity: 0.7 }} />;
  return (
    <>
      <BaseEdge id={id} path={path} style={{ stroke: data.color ?? "var(--teal)", strokeWidth: 2.5 }} className="edge-flow" />
      <circle r="5" fill={data.color ?? "var(--teal)"}>
        <animateMotion dur="1.4s" repeatCount="indefinite" path={path} />
      </circle>
      <EdgeLabelRenderer>
        <div className="pop-in pointer-events-none absolute rounded-full border border-line bg-panel px-2 py-0.5 font-mono text-[10px] shadow-sm" style={{ transform: `translate(-50%,-50%) translate(${lx}px,${ly}px)` }}>
          {data.label}
        </div>
      </EdgeLabelRenderer>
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

const nodeTypes = { bound: () => <div style={{ width: 1, height: 1 }} />, ring: RingNode, controller: ControllerNode, agent: AgentNode, card: CardNode };
const edgeTypes = { handoff: HandoffEdge, spoke: SpokeEdge, tether: TetherEdge };

/* ------------------------------------------------------------------ layout */

function cardSlots(angle: number, n: number) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const base = { x: dx * (R + 215), y: dy * (R + 175) };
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

function Flow({ snap, handoffs, toast, selectedAgent, onAgent, onOpen, onController }: Props) {
  const rf = useReactFlow();
  const [seen] = useState(() => new Set<string>());
  const [, force] = useState(0);
  useEffect(() => {
    const t = setInterval(() => force((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const { nodes, edges } = useMemo(() => {
    const agents = snap.agents;
    const N = agents.length;
    const nodes: Node[] = [
      { id: "ring", type: "ring", position: { x: 0, y: 0 }, data: {}, selectable: false, draggable: false, zIndex: -1 },
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy], k) => ({ id: `bound-${k}`, type: "bound", position: { x: sx * (R + 400), y: sy * (R + 250) }, data: {}, selectable: false, draggable: false })),
      { id: "you", type: "controller", position: { x: 0, y: 0 }, data: { name: snap.company.controller, needs: snap.stats.needsYou, company: snap.company.name }, draggable: false },
    ];
    const edges: Edge[] = [];
    agents.forEach((a, i) => {
      const angle = -Math.PI / 2 + (i / N) * Math.PI * 2;
      nodes.push({ id: a.id, type: "agent", position: { x: Math.cos(angle) * R, y: Math.sin(angle) * R }, data: { agent: a, selected: selectedAgent === a.id }, draggable: false });
      edges.push({ id: `spoke-${a.id}`, source: a.id, target: "you", type: "spoke", data: { waiting: a.status === "waiting" }, zIndex: 0 });
      const cards = a.cards.slice(0, a.cards.length > 4 && Math.abs(Math.sin(angle)) > 0.82 ? 4 : 4);
      cardSlots(angle, cards.length).forEach((p, k) => {
        const c = cards[k];
        const fresh = !seen.has(c.id);
        nodes.push({ id: `card-${c.id}`, type: "card", position: p, data: { card: c, fresh }, draggable: false });
        if (k === 0) edges.push({ id: `tether-${c.id}`, source: a.id, target: `card-${c.id}`, type: "tether", zIndex: -1 });
      });
    });
    const now = Date.now();
    const live = handoffs.filter((h) => now - h.at < 5200);
    const liveKeys = new Set(live.map((h) => `${h.from}>${h.to}`));
    for (const l of snap.links) {
      if (liveKeys.has(`${l.from_agent}>${l.to_agent}`)) continue;
      if (!agents.find((a) => a.id === l.from_agent) || !agents.find((a) => a.id === l.to_agent)) continue;
      edges.push({ id: `link-${l.from_agent}-${l.to_agent}`, source: l.from_agent, target: l.to_agent, type: "handoff", data: { weight: l.n }, zIndex: 0 });
    }
    for (const h of live) {
      const color = h.label === "approved" || h.label === "auto-approved" ? "var(--leaf)" : "var(--teal)";
      edges.push({ id: `live-${h.id}`, source: h.from, target: h.to, type: "handoff", data: { live: true, label: `${h.workItemId} · ${h.label}`, color }, zIndex: 5 });
    }
    return { nodes, edges };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap, handoffs, selectedAgent, Math.floor(Date.now() / 1000)]);

  useEffect(() => {
    for (const n of nodes) if (n.type === "card") seen.add(n.id.slice(5));
  }, [nodes, seen]);

  const toastAgent = toast ? snap.agents.find((a) => a.id === toast.agentId) : undefined;
  const showToast = toast && Date.now() - toast.at < 6000;

  return (
    <div className="relative h-full w-full canvas-bg">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        nodeOrigin={[0.5, 0.5]}
        fitView
        fitViewOptions={{ padding: 0.08 }}
        minZoom={0.25}
        maxZoom={2.5}
        nodesConnectable={false}
        proOptions={{ hideAttribution: true }}
        onNodeClick={(_, n) => {
          if (n.type === "card") onOpen((n.data as CardData).card.work_item_id);
          else if (n.type === "agent") onAgent(n.id);
          else if (n.type === "controller") onController();
        }}
      />
      <div className="absolute left-5 top-4 flex items-center gap-2 text-sm text-ink-2">
        <span className="font-medium text-ink">{snap.company.name}</span>
        <span className="text-ink-3">·</span>
        <span>{snap.agents.length} agents</span>
        {snap.company.simulated && <span className="rounded-full border border-line bg-panel px-2 py-0.5 text-[11px] text-ink-3">{snap.company.profile.disclaimer ?? "Simulated data"}</span>}
      </div>
      <div className="absolute bottom-5 left-5 flex items-center gap-1 rounded-full border border-line bg-panel p-1 shadow-sm">
        <button className="grid h-8 w-8 place-items-center rounded-full hover:bg-paper" onClick={() => rf.zoomOut()} aria-label="Zoom out"><Minus className="h-4 w-4" /></button>
        <button className="grid h-8 w-8 place-items-center rounded-full hover:bg-paper" onClick={() => rf.fitView({ padding: 0.08, duration: 400 })} aria-label="Fit"><Maximize2 className="h-4 w-4" /></button>
        <button className="grid h-8 w-8 place-items-center rounded-full hover:bg-paper" onClick={() => rf.zoomIn()} aria-label="Zoom in"><Plus className="h-4 w-4" /></button>
      </div>
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2">
        {showToast && (
          <button key={toast!.at} onClick={() => toast!.workItemId && onOpen(toast!.workItemId)} className="fade-up flex items-center gap-3 rounded-2xl bg-ink px-4 py-2.5 text-white shadow-xl">
            {toastAgent && <AgentAvatar icon={toastAgent.icon} color={toastAgent.color} size={26} />}
            <span className="text-sm">{toast!.text}</span>
            {toast!.workItemId && <span className="font-mono text-xs text-white/60">{toast!.workItemId}</span>}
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
