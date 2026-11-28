"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BookCheck, ChevronDown, Cpu, KanbanSquare, Loader2, Network, Plus, RotateCcw, ShieldCheck, Workflow } from "lucide-react";
import { Logo } from "@/components/bits";
import { AgentCanvas } from "@/components/canvas/agent-canvas";
import { CasePanel } from "@/components/case-panel";
import { Sidebar } from "@/components/sidebar";
import { AgentPanel, Audit, Board, KnowledgeGraph, Rules, SimulateDialog } from "@/components/views";
import { api, useCompany } from "@/lib/client";
import { cn } from "@/lib/format";

const TABS = [
  { key: "canvas", label: "Canvas", icon: Workflow },
  { key: "graph", label: "Knowledge graph", icon: Network },
  { key: "board", label: "Board", icon: KanbanSquare },
  { key: "rules", label: "Rulebook", icon: BookCheck },
  { key: "audit", label: "Audit trail", icon: ShieldCheck },
] as const;

export function Workspace({ id }: { id: string }) {
  const { snap, handoffs, toast, refresh, version } = useCompany(id);
  const router = useRouter();
  const params = useSearchParams();
  const tab = params.get("tab") ?? "canvas";
  const [panel, setPanel] = useState<{ kind: "case" | "agent"; id: string } | null>(null);
  const [rule, setRule] = useState<string | null>(null);
  const [sim, setSim] = useState(false);
  const [companies, setCompanies] = useState<{ id: string; name: string }[]>([]);
  const [menu, setMenu] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    api<{ companies: { id: string; name: string; onboarded: number }[] }>("/api/companies").then((r) => setCompanies(r.companies.filter((c) => c.onboarded))).catch(() => {});
  }, [id]);

  const setTab = (t: string) => router.replace(`/c/${id}${t === "canvas" ? "" : `?tab=${t}`}`);
  const open = (wi: string) => setPanel({ kind: "case", id: wi });

  if (!snap) return <div className="grid h-screen place-items-center"><Loader2 className="h-6 w-6 animate-spin text-ink-3" /></div>;

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-panel px-4">
        <Link href="/" className="mr-2"><Logo /></Link>
        <div className="relative">
          <button onClick={() => setMenu((m) => !m)} className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-line px-2.5 py-1.5 text-sm hover:border-ink-3">
            {snap.company.name} <ChevronDown className="h-3.5 w-3.5 text-ink-3" />
          </button>
          {menu && (
            <div className="pop-in absolute left-0 top-10 z-50 w-56 rounded-xl border border-line bg-panel p-1 shadow-xl" onMouseLeave={() => setMenu(false)}>
              {companies.map((c) => (
                <Link key={c.id} href={`/c/${c.id}`} className={cn("block rounded-lg px-3 py-2 text-sm hover:bg-paper", c.id === id && "font-medium")} onClick={() => setMenu(false)}>{c.name}</Link>
              ))}
              <Link href="/onboard" className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-saffron hover:bg-paper"><Plus className="h-4 w-4" /> Onboard a company</Link>
            </div>
          )}
        </div>
        <nav className="ml-2 flex items-center gap-1">
          {TABS.map((t) => (
            <button key={t.key} onClick={() => setTab(t.key)} className={cn("flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm", tab === t.key ? "bg-paper font-medium text-ink" : "text-ink-2 hover:text-ink")}>
              <t.icon className="h-4 w-4" /> <span className={cn(tab !== t.key && "hidden lg:inline")}>{t.label}</span>
              {t.key === "rules" && snap.policies.some((p) => p.status === "PROPOSED") && <span className="h-1.5 w-1.5 rounded-full bg-saffron" />}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[11px] text-ink-3 xl:flex" title="Model powering explanations, interviews and free-text scenarios">
            <Cpu className="h-3 w-3" /> {snap.llm}
          </span>
          {snap.company.simulated && (
            <button
              onClick={async () => {
                setResetting(true);
                setPanel(null);
                await api(`/api/c/${id}/reset`, {});
                await refresh();
                setResetting(false);
              }}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-ink-2 hover:text-ink"
            >
              <RotateCcw className={cn("h-4 w-4", resetting && "animate-spin")} /> <span className="hidden whitespace-nowrap lg:inline">Reset demo</span>
            </button>
          )}
          <button onClick={() => setSim(true)} className="flex items-center gap-1.5 rounded-lg bg-ink px-3 py-1.5 text-sm font-medium text-white hover:bg-ink/90">
            <Plus className="h-4 w-4" /> <span className="whitespace-nowrap">Simulate<span className="hidden lg:inline"> event</span></span>
          </button>
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <main className="min-w-0 flex-1">
          {tab === "canvas" && (
            <AgentCanvas
              snap={snap}
              handoffs={handoffs}
              toast={toast}
              selectedAgent={panel?.kind === "agent" ? panel.id : null}
              onAgent={(a) => setPanel({ kind: "agent", id: a })}
              onOpen={open}
              onController={() => {
                const first = snap.approvals[0];
                if (first) open(first.work_item_id);
                else if (snap.policies.find((p) => p.status === "PROPOSED")) setTab("rules");
              }}
            />
          )}
          {tab === "graph" && <KnowledgeGraph snap={snap} version={version} />}
          {tab === "board" && <Board snap={snap} onOpen={open} />}
          {tab === "rules" && <Rules snap={snap} focus={rule} onChanged={refresh} />}
          {tab === "audit" && <Audit snap={snap} version={version} />}
        </main>
        <aside className="w-[340px] shrink-0 xl:w-[400px] border-l border-line bg-panel">
          {panel?.kind === "case" ? (
            <CasePanel key={panel.id} snap={snap} id={panel.id} version={version} onBack={() => setPanel(null)} />
          ) : panel?.kind === "agent" ? (
            <AgentPanel snap={snap} id={panel.id} onBack={() => setPanel(null)} onOpen={open} />
          ) : (
            <Sidebar
              snap={snap}
              onOpen={open}
              onRule={(r) => {
                setRule(r);
                setTab("rules");
              }}
            />
          )}
        </aside>
      </div>
      {sim && <SimulateDialog snap={snap} onClose={() => setSim(false)} />}
    </div>
  );
}
