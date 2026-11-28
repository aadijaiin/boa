"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BookCheck, ChevronDown, Cpu, Inbox, KanbanSquare, Loader2, Network, Plus, RotateCcw, ShieldCheck, Workflow } from "lucide-react";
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

/** Phones get a bottom bar; "Inbox" is the sidebar as its own screen. */
const MOBILE_TABS = [
  { key: "canvas", label: "Agents", icon: Workflow },
  { key: "inbox", label: "Inbox", icon: Inbox },
  { key: "board", label: "Board", icon: KanbanSquare },
  { key: "graph", label: "Graph", icon: Network },
  { key: "rules", label: "Rules", icon: BookCheck },
  { key: "audit", label: "Audit", icon: ShieldCheck },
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

  if (!snap) return <div className="grid h-dvh place-items-center"><Loader2 className="h-6 w-6 animate-spin text-ink-3" /></div>;

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-panel px-3 md:px-4">
        <Link href="/" className="mr-1 md:mr-2"><Logo /></Link>
        <div className="relative min-w-0">
          <button onClick={() => setMenu((m) => !m)} className="flex max-w-[9.5rem] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line px-2.5 py-1.5 text-sm hover:border-ink-3 md:max-w-none">
            <span className="truncate">{snap.company.name}</span> <ChevronDown className="h-3.5 w-3.5 text-ink-3" />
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
        <nav className="ml-2 hidden items-center gap-1 md:flex">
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
              className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-ink-2 hover:text-ink md:px-2.5"
              aria-label="Reset demo"
            >
              <RotateCcw className={cn("h-4 w-4", resetting && "animate-spin")} /> <span className="hidden whitespace-nowrap lg:inline">Reset demo</span>
            </button>
          )}
          <button onClick={() => setSim(true)} aria-label="Simulate event" className="flex items-center gap-1.5 rounded-lg bg-ink px-2.5 py-1.5 text-sm font-medium text-white hover:bg-ink/90 md:px-3">
            <Plus className="h-4 w-4" /> <span className="hidden whitespace-nowrap sm:inline">Simulate<span className="hidden lg:inline"> event</span></span>
          </button>
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <main className="min-w-0 flex-1">
          {(tab === "canvas" || tab === "inbox") && (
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
        <aside
          className={cn(
            "shrink-0 bg-panel md:static md:z-auto md:block md:w-[340px] md:border-l md:border-line xl:w-[400px]",
            panel || tab === "inbox" ? "fixed inset-x-0 bottom-16 top-14 z-40 overflow-hidden md:inset-auto" : "hidden",
          )}
        >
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
      <nav className="flex h-16 shrink-0 items-stretch justify-around border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] md:hidden">
        {MOBILE_TABS.map((t) => {
          const active = (tab === t.key && !(panel && t.key !== "inbox")) || (t.key === "inbox" && !!panel);
          const badge = t.key === "inbox" ? snap.stats.needsYou : t.key === "rules" && snap.policies.some((p) => p.status === "PROPOSED") ? -1 : 0;
          return (
            <button
              key={t.key}
              onClick={() => {
                setPanel(null);
                setTab(t.key);
              }}
              className={cn("relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[10.5px]", active ? "font-medium text-ink" : "text-ink-3")}
            >
              <t.icon className="h-5 w-5" />
              {t.label}
              {badge > 0 && <span className="absolute right-[calc(50%-18px)] top-2 grid h-4 min-w-4 place-items-center rounded-full bg-saffron px-1 text-[9.5px] font-semibold text-white">{badge}</span>}
              {badge < 0 && <span className="absolute right-[calc(50%-14px)] top-2.5 h-1.5 w-1.5 rounded-full bg-saffron" />}
            </button>
          );
        })}
      </nav>
      {sim && <SimulateDialog snap={snap} onClose={() => setSim(false)} />}
    </div>
  );
}
