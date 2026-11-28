"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ReactFlow, ReactFlowProvider, useReactFlow } from "@xyflow/react";
import { ArrowRight, ArrowUp, Check, Database, Download, FileSpreadsheet, FileText, Globe, Link2, Loader2, Sparkles, StickyNote, Upload, Wand2 } from "lucide-react";
import { AgentAvatar, Logo } from "@/components/bits";
import { kgEdgeTypes, kgNodeTypes, layoutKG } from "@/components/views";
import { api, useNow } from "@/lib/client";
import { cn } from "@/lib/format";

type Step = "intro" | "data" | "interview" | "team";
const DEMOS = [
  { pack: "sarvam", name: "Sarvam AI", controller: "", website: "", about: "Indic foundation-model lab in Bengaluru; rents GPUs and sells API access" },
  { pack: "amul", name: "Amul", controller: "Rakesh", website: "", about: "Dairy cooperative in Anand; buys milk from village societies, sells through distributors" },
];

const KIND_LABEL: Record<string, string> = {
  gpu_invoice_line: "GPU invoice lines", instance_lifecycle: "Instance lifecycle", provider_meter: "Provider meter", job_log: "Job logs", contract: "Contracts", api_meter: "API usage meter", customer_invoice: "Customer invoices", purchase_invoice: "Purchase invoices", gstr2b: "GSTR-2B", po: "Purchase orders", grn: "Goods receipts", scheme_claim: "Scheme claims", secondary_sales: "Secondary sales", milk_bill: "Milk bills", milk_quality: "Lab tests", freight_invoice: "Freight invoices", trip_log: "Trip logs", ledger_history: "Past payables", precedent: "Past judgement calls",
};

export function Onboarding() {
  const router = useRouter();
  const params = useSearchParams();
  const [step, setStepRaw] = useState<Step>((params.get("step") as Step) ?? "intro");
  const [id, setId] = useState<string | null>(params.get("id"));
  const [form, setForm] = useState({ name: "", controller: "", website: "", about: "" });
  const [pack, setPack] = useState<string | null>(params.get("pack"));
  const setStep = (s: Step, newId = id) => {
    setStepRaw(s);
    if (newId) router.replace(`/onboard?id=${newId}&step=${s}${pack ? `&pack=${pack}` : ""}`);
  };
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [research, setResearch] = useState<any>(null);
  const [sources, setSources] = useState<any[]>([]);
  const [graphTick, setGraphTick] = useState(0);
  const bump = () => setGraphTick((t) => t + 1);

  const start = async () => {
    setBusy("start");
    setErr(null);
    try {
      const r = await api<{ id: string }>("/api/onboard", form);
      setId(r.id);
      setStep("data", r.id);
      bump();
      api(`/api/onboard/${r.id}/research`, {}).then((x) => { setResearch(x); bump(); }).catch(() => setResearch({ inferred: [] }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-panel px-3 md:gap-4 md:px-5">
        <Link href="/" className="shrink-0"><Logo /></Link>
        <div className="flex min-w-0 items-center gap-0.5 text-sm md:gap-1">
          {(["intro", "data", "interview", "team"] as Step[]).map((s, i) => (
            <span key={s} className={cn("flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 md:px-3", step === s ? "bg-ink text-white" : "text-ink-3")}>
              <span className="font-mono text-[11px]">{i + 1}</span> <span className={cn(step !== s && "hidden md:inline")}>{{ intro: "Company", data: "Your records", interview: "Interview", team: "Your team" }[s]}</span>
            </span>
          ))}
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="scroll-thin min-h-0 w-full flex-1 overflow-y-auto bg-panel md:w-[560px] md:flex-none md:shrink-0 md:border-r md:border-line">
          {step === "intro" && (
            <div className="px-5 py-8 md:px-8 md:py-10">
              <h1 className="text-4xl leading-tight" style={{ fontFamily: "var(--font-display)" }}>Tell us who you are.<br />We’ll figure out the rest.</h1>
              <p className="mt-3 text-[15px] text-ink-2">Give us your records in whatever shape they’re in. Agents read them, ask you a few quick questions, build a map of your company and hire themselves into the seats you need.</p>
              <div className="mt-8 space-y-3">
                <Field label="Your name" value={form.controller} onChange={(v) => setForm({ ...form, controller: v })} placeholder="Your name" />
                <Field label="Company" value={form.name} onChange={(v) => setForm({ ...form, name: v })} placeholder="Acme Industries" />
                <Field label="Website (optional — we’ll read it)" value={form.website} onChange={(v) => setForm({ ...form, website: v })} placeholder="acme.in" icon={<Globe className="h-4 w-4 text-ink-3" />} />
                <Field label="One line about it" value={form.about} onChange={(v) => setForm({ ...form, about: v })} placeholder="We make and sell…" />
              </div>
              {err && <div className="mt-3 text-sm text-rose">{err}</div>}
              <button disabled={!form.name.trim() || !!busy} onClick={start} className="mt-6 flex items-center gap-2 rounded-xl bg-ink px-5 py-3 text-sm font-medium text-white disabled:opacity-40">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />} Start onboarding
              </button>
              <div className="mt-10 rounded-2xl border border-line bg-paper p-4">
                <div className="text-sm font-medium">Or replay a demo company</div>
                <p className="mt-1 text-[13px] text-ink-3">Fills the form and uses that company’s sample files — the same path your own files take. All records are made up.</p>
                <div className="mt-3 flex gap-2">
                  {DEMOS.map((d) => (
                    <button key={d.pack} onClick={() => { setForm({ name: d.name, controller: d.controller, website: d.website, about: d.about }); setPack(d.pack); }} className={cn("rounded-xl border bg-panel px-3 py-2 text-sm", pack === d.pack ? "border-ink" : "border-line hover:border-ink-3")}>
                      {d.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
          {step === "data" && id && <DataStep id={id} pack={pack} research={research} sources={sources} setSources={setSources} onChange={bump} onNext={() => setStep("interview")} />}
          {step === "interview" && id && <InterviewStep id={id} pack={pack} onChange={bump} onNext={() => setStep("team")} />}
          {step === "team" && id && <TeamStep id={id} controller={form.controller} onDone={() => router.push(`/c/${id}`)} />}
        </div>
        {/* on phones the live map is a strip under the form, so it still grows as you answer */}
        <div className={cn("relative min-w-0 shrink-0 border-t border-line md:flex-1 md:border-t-0", id ? "h-[34vh] md:h-auto" : "hidden md:block")}>
          {id ? <LiveGraph id={id} tick={graphTick} /> : <EmptyGraph />}
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, icon }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; icon?: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[13px] text-ink-2">{label}</span>
      <div className="mt-1 flex items-center gap-2 rounded-xl border border-line bg-panel px-3 py-2.5 focus-within:border-ink-3">
        {icon}
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-3" />
      </div>
    </label>
  );
}

/* ------------------------------------------------------------------ step 2: data */

function DataStep({ id, pack, research, sources, setSources, onChange, onNext }: { id: string; pack: string | null; research: any; sources: any[]; setSources: (f: (s: any[]) => any[]) => void; onChange: () => void; onNext: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [mode, setMode] = useState<null | "sheet" | "db" | "notes">(null);
  const [val, setVal] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  const send = async (key: string, body: any) => {
    setBusy(key);
    setErr(null);
    try {
      const r = body instanceof FormData ? await fetch(`/api/onboard/${id}/source`, { method: "POST", body }).then(async (x) => { const d = await x.json(); if (!x.ok) throw new Error(d.error); return d; }) : await api<any>(`/api/onboard/${id}/source`, body);
      setSources((s) => [...s, ...r.sources]);
      setMode(null);
      setVal("");
      onChange();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const upload = (files: FileList | null) => {
    if (!files?.length) return;
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append("files", f));
    send("files", fd);
  };
  const totalRecords = sources.reduce((a, s) => a + (s.profiles?.reduce((b: number, p: any) => b + p.imported, 0) ?? 0), 0);

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <AgentLine role="liaison" icon="Sparkles" color="#e8771b" name="Research agent">
        {research == null ? (
          <span className="flex items-center gap-2 text-ink-3"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Reading what’s public about you…</span>
        ) : research.inferred?.length ? (
          <>
            {research.summary ?? "Here’s what I could infer"} — I’ve added {research.inferred.length} unconfirmed facts to your graph (dashed). The interview will confirm them.
          </>
        ) : (
          <>Nothing public to read{research.summary ? `: ${research.summary}` : ""}. Your records and answers will do the work.</>
        )}
      </AgentLine>

      <h2 className="mt-8 text-2xl" style={{ fontFamily: "var(--font-display)" }}>Hand over your records</h2>
      <p className="mt-1 text-[14px] text-ink-2">Files, sheets, a database — whatever you keep. Nothing needs cleaning first; the Data Steward maps it.</p>

      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}
        onClick={() => fileRef.current?.click()}
        className={cn("mt-4 flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed px-6 py-7 text-center transition", drag ? "border-saffron bg-saffron-soft" : "border-line-2 hover:border-ink-3")}
      >
        {busy === "files" ? <Loader2 className="h-6 w-6 animate-spin text-ink-3" /> : <Upload className="h-6 w-6 text-ink-3" />}
        <div className="mt-2 text-[14px] font-medium">Drop files or click to upload</div>
        <div className="text-[12px] text-ink-3">CSV · Excel · PDF invoices & contracts · Tally XML · JSON · notes</div>
        <input ref={fileRef} type="file" multiple hidden onChange={(e) => upload(e.target.files)} accept=".csv,.tsv,.xlsx,.xls,.pdf,.xml,.json,.txt,.md" />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <SourceBtn icon={<FileSpreadsheet className="h-4 w-4" />} label="Google Sheet" active={mode === "sheet"} onClick={() => setMode(mode === "sheet" ? null : "sheet")} />
        <SourceBtn icon={<Database className="h-4 w-4" />} label="Database" active={mode === "db"} onClick={() => setMode(mode === "db" ? null : "db")} />
        <SourceBtn icon={<StickyNote className="h-4 w-4" />} label="Paste notes" active={mode === "notes"} onClick={() => setMode(mode === "notes" ? null : "notes")} />
      </div>
      {mode && (
        <div className="fade-up mt-3">
          {mode === "notes" ? (
            <textarea value={val} onChange={(e) => setVal(e.target.value)} rows={4} placeholder="SOPs, approval limits, how month-end works…" className="w-full resize-none rounded-xl border border-line px-3 py-2 text-[13px] outline-none focus:border-ink-3" />
          ) : (
            <input value={val} onChange={(e) => setVal(e.target.value)} placeholder={mode === "sheet" ? "https://docs.google.com/spreadsheets/d/…  (anyone with link can view)" : "postgres://readonly@host/db · mysql://… · samples/amul/erp-replica.sqlite"} className="w-full rounded-xl border border-line px-3 py-2.5 font-mono text-[12.5px] outline-none focus:border-ink-3" />
          )}
          {mode === "db" && <div className="mt-1 text-[11.5px] text-ink-3">Read-only session; we only list tables and SELECT rows (max 5,000 per table).</div>}
          <button disabled={!val.trim() || !!busy} onClick={() => send(mode, { [mode]: val })} className="mt-2 flex items-center gap-1.5 rounded-xl bg-ink px-3.5 py-2 text-[13px] text-white disabled:opacity-40">
            {busy === mode ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />} Connect
          </button>
        </div>
      )}
      {pack && (
        <div className="mt-4 flex items-center justify-between rounded-2xl border border-saffron/40 bg-saffron-soft/60 p-3.5">
          <div className="text-[13px]">
            <div className="font-medium">Use the {pack === "amul" ? "Amul" : "Sarvam"} sample pack</div>
            <a href={`/samples/${pack}/manifest.json`} target="_blank" className="flex items-center gap-1 text-[12px] text-ink-3 hover:text-ink" onClick={(e) => e.stopPropagation()}>
              <Download className="h-3 w-3" /> see the files (CSV, SQLite ERP, {pack === "sarvam" ? "Tally XML, " : ""}contracts)
            </a>
          </div>
          <button disabled={!!busy} onClick={() => send("pack", { pack })} className="flex items-center gap-1.5 rounded-xl bg-ink px-3.5 py-2 text-[13px] text-white">
            {busy === "pack" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} Load files
          </button>
        </div>
      )}
      {err && <div className="mt-3 text-[13px] text-rose">{err}</div>}

      {sources.length > 0 && (
        <div className="mt-6">
          <AgentLine role="steward" icon="Database" color="#5B6CF0" name="Data Steward">
            Mapped {sources.length} source{sources.length > 1 ? "s" : ""} into {totalRecords.toLocaleString("en-IN")} records. Here’s what each one is and what I couldn’t use.
          </AgentLine>
          <div className="mt-3 space-y-2">
            {sources.map((s) => (
              <div key={s.id} className="fade-up rounded-xl border border-line p-3">
                <div className="flex items-center gap-2 text-[13px] font-medium">
                  {s.type === "pdf" || s.type === "text" ? <FileText className="h-4 w-4 text-ink-3" /> : s.type === "sqlite" || s.type === "postgres" || s.type === "mysql" ? <Database className="h-4 w-4 text-ink-3" /> : <FileSpreadsheet className="h-4 w-4 text-ink-3" />}
                  {s.name}
                </div>
                {s.profiles?.map((p: any) => (
                  <div key={p.table} className="mt-1.5 pl-6 text-[12px]">
                    <div className="flex items-center gap-2">
                      <span className="text-ink-2">{p.table.includes("›") ? p.table.split("›")[1].trim() : p.table}</span>
                      <ArrowRight className="h-3 w-3 text-ink-3" />
                      <span className={cn("rounded-md px-1.5 py-0.5 font-medium", p.mapping.kind ? "bg-leaf-soft text-leaf" : "bg-paper text-ink-3")}>{p.mapping.kind ? KIND_LABEL[p.mapping.kind] ?? p.mapping.kind : "reference only"}</span>
                      <span className="text-ink-3">{p.imported} rows · {p.mapping.by} {Math.round(p.mapping.confidence * 100)}%</span>
                    </div>
                    {p.mapping.kind && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {Object.entries(p.mapping.fieldMap).slice(0, 7).map(([f, c]: any) => (
                          <span key={f} className="rounded bg-paper px-1.5 py-0.5 font-mono text-[10px] text-ink-3">{c === f ? f : `${c} → ${f}`}</span>
                        ))}
                      </div>
                    )}
                    {p.issues.map((x: string) => <div key={x} className="mt-0.5 text-[11.5px] text-saffron">• {x}</div>)}
                  </div>
                ))}
                {s.summary && <div className="mt-1 pl-6 text-[12px] text-ink-3">{s.summary}</div>}
              </div>
            ))}
          </div>
        </div>
      )}
      <button onClick={onNext} className="mt-8 flex items-center gap-2 rounded-xl bg-ink px-5 py-3 text-sm font-medium text-white">
        <ArrowRight className="h-4 w-4" /> {sources.length ? "Continue to the interview" : "Skip — just interview me"}
      </button>
    </div>
  );
}

function SourceBtn({ icon, label, onClick, active }: { icon: React.ReactNode; label: string; onClick: () => void; active: boolean }) {
  return (
    <button onClick={onClick} className={cn("flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-[13px]", active ? "border-ink bg-paper" : "border-line hover:border-ink-3")}>
      {icon} {label}
    </button>
  );
}

function AgentLine({ icon, color, name, role, children }: { icon: string; color: string; name: string; role?: string; children: React.ReactNode }) {
  return (
    <div className="fade-up flex gap-3">
      <AgentAvatar role={role} icon={icon} color={color} size={30} />
      <div className="min-w-0 flex-1">
        <div className="text-[11px] text-ink-3">{name}</div>
        <div className="text-[14px] leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ step 3: interview */

function InterviewStep({ id, pack, onChange, onNext }: { id: string; pack: string | null; onChange: () => void; onNext: () => void }) {
  const [msgs, setMsgs] = useState<{ role: string; content: string; meta?: any }[]>([]);
  const [next, setNext] = useState<any>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [script, setScript] = useState<{ q: string; a: string }[]>([]);
  const [added, setAdded] = useState<string[]>([]);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api<any>(`/api/onboard/${id}/interview`).then((r) => {
      setMsgs(r.transcript);
      setNext(r.next);
    });
    if (pack)
      fetch(`/samples/${pack}/finance-notes.md`).then((r) => r.text()).then((md) => {
        const lines = md.split("\n");
        const pairs: { q: string; a: string }[] = [];
        lines.forEach((l, i) => { if (l.startsWith("- ") && /^ {2}\S/.test(lines[i + 1] ?? "")) pairs.push({ q: l.slice(2), a: lines[i + 1].trim() }); });
        setScript(pairs);
      });
  }, [id, pack]);
  useEffect(() => { void end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy]);

  const send = useCallback(async (t: string) => {
    if (!t.trim()) return;
    setBusy(true);
    setText("");
    setMsgs((m) => [...m, { role: "user", content: t }]);
    try {
      const r = await api<any>(`/api/onboard/${id}/interview`, { text: t });
      setAdded(r.added.map((n: any) => n.label));
      onChange();
      setNext(r.next);
      if (!r.next.done) setMsgs((m) => [...m, { role: "agent", content: r.next.question, meta: { chips: r.next.chips, level: r.next.level } }]);
    } finally {
      setBusy(false);
    }
  }, [id, onChange]);

  const autopilot = useMemo(() => {
    const used = new Set(msgs.filter((m) => m.role === "user").map((m) => m.content));
    const current = [...msgs].reverse().find((m) => m.role === "agent")?.content ?? "";
    const words = (t: string) => new Set(t.toLowerCase().match(/[a-z]{4,}/g) ?? []);
    const TOPIC: [RegExp, RegExp][] = [
      [/money come|what does|in one line/i, /in one line|how does money|what does/i],
      [/money go|cost/i, /biggest cost|money go|cost/i],
      [/systems|records/i, /how do you know|systems|records|ran\b/i],
      [/vendors|suppliers|customers/i, /distributors get|how is api|vendors|customers/i],
      [/disagree/i, /disagree|bill for time|leakage/i],
      [/approv/i, /approv/i],
      [/gst|tds|compliance/i, /gst|tds/i],
      [/judgement|precedent|follow/i, /judgement|subsidis|grace/i],
    ];
    const cw = words(current);
    const ranked = script
      .filter((p) => !used.has(p.a))
      .map((p) => {
        let score = [...words(p.q)].filter((w) => cw.has(w)).length;
        for (const [qa, qb] of TOPIC) if (qa.test(current) && qb.test(p.q)) score += 5;
        return { p, score };
      })
      .sort((x, y) => y.score - x.score);
    return ranked[0]?.p.a;
  }, [msgs, script]);

  return (
    <div className="flex h-full flex-col">
      <div className="scroll-thin flex-1 space-y-4 overflow-y-auto px-5 py-6 md:px-8 md:py-8">
        <AgentLine role="liaison" icon="Sparkles" color="#e8771b" name="Onboarding agent">
          A few quick questions — broad first, then I’ll dig where it matters. Tap a suggestion or type your own.
        </AgentLine>
        {msgs.map((m, i) =>
          m.role === "agent" ? (
            <div key={i} className="fade-up">
              <div className="mb-1 flex items-center gap-2 text-[11px] text-ink-3">
                <span className={cn("rounded-full px-1.5 py-0.5 font-mono", m.meta?.level === "micro" ? "bg-teal-soft text-teal" : "bg-paper")}>{m.meta?.level ?? "macro"}</span>
                Question {msgs.slice(0, i + 1).filter((x) => x.role === "agent").length}
              </div>
              <div className="text-[16px] font-medium leading-snug">{m.content}</div>
            </div>
          ) : (
            <div key={i} className="fade-up ml-auto w-fit max-w-[85%] rounded-2xl bg-paper px-3.5 py-2 text-[14px]">{m.content}</div>
          ),
        )}
        {busy && <div className="flex items-center gap-2 text-[13px] text-ink-3"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Adding to your graph…</div>}
        {!busy && added.length > 0 && (
          <div className="fade-up flex flex-wrap items-center gap-1 text-[11.5px] text-ink-3">
            <Sparkles className="h-3 w-3 text-saffron" /> added {added.slice(0, 5).map((a) => <span key={a} className="rounded bg-saffron-soft px-1.5 py-0.5 text-ink-2">{a}</span>)}
          </div>
        )}
        {next?.done && (
          <div className="fade-up rounded-2xl border border-leaf/30 bg-leaf-soft p-4 text-[14px]">
            That’s enough to start. I’ll propose a team that fits what I learned.
            <button onClick={onNext} className="mt-3 flex items-center gap-2 rounded-xl bg-ink px-4 py-2 text-sm text-white"><ArrowRight className="h-4 w-4" /> Form my team</button>
          </div>
        )}
        <div ref={end} />
      </div>
      {!next?.done && (
        <div className="shrink-0 border-t border-line px-6 py-4">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {autopilot && (
              <button disabled={busy} onClick={() => send(autopilot)} className="flex items-center gap-1 rounded-full border border-saffron/50 bg-saffron-soft px-3 py-1 text-[12px] text-ink">
                <Wand2 className="h-3 w-3 text-saffron" /> Answer from finance notes
              </button>
            )}
            {(next?.chips ?? []).map((c: string) => (
              <button key={c} disabled={busy} onClick={() => send(c)} className="rounded-full border border-line px-3 py-1 text-[12px] text-ink-2 hover:border-ink-3">{c}</button>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex items-center gap-2 rounded-2xl border border-line py-1.5 pl-4 pr-1.5 focus-within:border-ink-3">
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Your answer" className="flex-1 bg-transparent text-[14px] outline-none" />
            <button disabled={!text.trim() || busy} className="grid h-8 w-8 place-items-center rounded-full bg-ink text-white disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
          </form>
          <button onClick={onNext} className="mt-2 text-[12px] text-ink-3 hover:text-ink">Skip to team →</button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ step 4: team */

function TeamStep({ id, controller, onDone }: { id: string; controller: string; onDone: () => void }) {
  const [data, setData] = useState<{ agents: any[]; policies: any[] } | null>(null);
  const [pick, setPick] = useState<Set<string>>(new Set());
  const [pol, setPol] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api<any>(`/api/onboard/${id}/team`, {}).then((r) => {
      setData(r);
      setPick(new Set(r.agents.filter((a: any) => a.recommended).map((a: any) => a.id)));
    });
  }, [id]);
  if (!data) return <div className="flex items-center gap-2 px-5 py-10 text-ink-3 md:px-8"><Loader2 className="h-4 w-4 animate-spin" /> Reading your graph and data to form a team…</div>;
  const go = async () => {
    setBusy(true);
    await api(`/api/onboard/${id}/finish`, { agents: [...pick], policies: [...pol], controller: controller || undefined });
    onDone();
  };
  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <h2 className="text-2xl" style={{ fontFamily: "var(--font-display)" }}>Your agent team</h2>
      <p className="mt-1 text-[14px] text-ink-2">Picked from what your data and answers showed. Each agent gets only the tools its seat needs; none can approve anything.</p>
      <div className="mt-5 space-y-2">
        {data.agents.map((a) => {
          const on = pick.has(a.id);
          return (
            <button key={a.id} onClick={() => setPick((s) => { const n = new Set(s); if (n.has(a.id)) n.delete(a.id); else n.add(a.id); return n; })} className={cn("fade-up flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition", on ? "border-ink bg-panel" : "border-line opacity-60")}>
              <AgentAvatar role={a.archetype} icon={a.icon} color={a.color} size={38} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[14px] font-semibold">{a.name}</span>
                  {a.recommended && <span className="rounded-full bg-leaf-soft px-1.5 py-0.5 text-[10px] text-leaf">recommended</span>}
                </div>
                <div className="text-[12.5px] text-ink-2">{a.role}</div>
                <div className="mt-1 text-[12.5px]"><span className="text-ink-3">Why: </span>{a.reason}</div>
                <div className="mt-1.5 flex flex-wrap gap-1">{a.tools.map((t: string) => <span key={t} className="rounded bg-paper px-1.5 py-0.5 font-mono text-[10px] text-ink-3">{t}</span>)}</div>
              </div>
              <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-md border", on ? "border-ink bg-ink text-white" : "border-line-2")}>{on && <Check className="h-3.5 w-3.5" />}</span>
            </button>
          );
        })}
      </div>
      {data.policies.length > 0 && (
        <div className="mt-6">
          <div className="text-[15px] font-medium">Rules I learned from your history</div>
          <div className="mt-2 space-y-2">
            {data.policies.map((p) => (
              <label key={p.id} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-saffron/40 bg-saffron-soft/50 p-3">
                <input type="checkbox" className="mt-1" checked={pol.has(p.id)} onChange={() => setPol((s) => { const n = new Set(s); if (n.has(p.id)) n.delete(p.id); else n.add(p.id); return n; })} />
                <div>
                  <div className="text-[13.5px] font-medium">{p.title}</div>
                  <div className="text-[12.5px] text-ink-2">{p.description}</div>
                </div>
              </label>
            ))}
          </div>
        </div>
      )}
      <button disabled={busy || !pick.size} onClick={go} className="mt-8 flex items-center gap-2 rounded-xl bg-ink px-5 py-3 text-sm font-medium text-white disabled:opacity-40">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Start the team ({pick.size} agents)
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ graph */

function GraphInner({ id, tick }: { id: string; tick: number }) {
  const [g, setG] = useState<{ nodes: any[]; edges: any[] } | null>(null);
  const rf = useReactFlow();
  const now = useNow(2000);
  useEffect(() => {
    api<any>(`/api/c/${id}/graph`).then(setG).catch(() => {});
  }, [id, tick]);
  const laid = useMemo(() => {
    if (!g) return null;
    const l = layoutKG(g.nodes, g.edges, [], false);
    l.nodes.forEach((n) => { (n.data as any).fresh = now - Date.parse((n.data as any).n.created_at ?? 0) < 5000; });
    return l;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g]);
  useEffect(() => {
    const t = setTimeout(() => rf.fitView({ padding: 0.15, duration: 500 }), 60);
    return () => clearTimeout(t);
  }, [laid, rf]);
  if (!laid) return null;
  return (
    <>
      <ReactFlow nodes={laid.nodes} edges={laid.edges} nodeTypes={kgNodeTypes} edgeTypes={kgEdgeTypes} nodeOrigin={[0.5, 0.5]} fitView minZoom={0.2} maxZoom={1.4} proOptions={{ hideAttribution: true }} />
      <div className="absolute left-3 top-2 max-w-[calc(100%-1.5rem)] rounded-2xl border border-line bg-panel/95 px-3 py-2 shadow-sm md:left-5 md:top-4 md:px-3.5 md:py-2.5">
        <div className="text-[13px] font-medium">Company knowledge graph</div>
        <div className="hidden text-[12px] text-ink-3 md:block">{g!.nodes.length} entities · {g!.edges.length} relations · dashed = inferred, not yet confirmed</div>
      </div>
    </>
  );
}

function LiveGraph({ id, tick }: { id: string; tick: number }) {
  return (
    <div className="relative h-full canvas-bg">
      <ReactFlowProvider>
        <GraphInner id={id} tick={tick} />
      </ReactFlowProvider>
    </div>
  );
}

function EmptyGraph() {
  return (
    <div className="grid h-full place-items-center canvas-bg">
      <div className="max-w-sm text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-ink text-2xl text-white" style={{ fontFamily: "var(--font-display)" }}>?</div>
        <div className="mt-4 text-[15px] font-medium">Your company map grows here</div>
        <div className="mt-1 text-[13px] text-ink-3">Departments, processes, systems, vendors, approvals and past judgement calls — from your records and your answers.</div>
      </div>
    </div>
  );
}
