/* eslint-disable @typescript-eslint/no-explicit-any */
import { z } from "zod";
import { inr } from "@/lib/format";
import { ARCHETYPES, KIND_LABEL, PIPELINES } from "./archetypes";
import { audit } from "./audit";
import { emit } from "./bus";
import { all, get, j, now, run } from "./db";
import { CANONICAL, loadRecords, records } from "./domain/records";
import { chat, json, llmEnabled } from "./llm";
import { detect } from "./runtime";
import { triggerFor } from "./domain/checks";
import { addAgent } from "./sim/seed";

const NODE_TYPES = ["company", "department", "role", "process", "vendor", "customer", "system", "policy", "metric", "fact"] as const;
const NodeType = z.string().transform((t) => ((NODE_TYPES as readonly string[]).includes(t?.toLowerCase()) ? t.toLowerCase() : "fact") as (typeof NODE_TYPES)[number]);
const asObj = (fallbackKey: string) => (v: unknown) => (typeof v === "string" ? { [fallbackKey]: v } : v);
const edgeIn = (v: any) => (v && typeof v === "object" ? { src: v.src ?? v.source ?? v.from, dst: v.dst ?? v.target ?? v.to, label: v.label ?? v.relation ?? v.type } : v);
const capped = <T extends z.ZodTypeAny>(item: T, n: number) => z.array(item).nullish().transform((a) => (a ?? []).slice(0, n));
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "x";

/* ------------------------------------------------------------------ start */

export async function startCompany(input: { name: string; website?: string; about?: string; controller?: string }) {
  let id = slug(input.name);
  if (["sarvam", "amul"].includes(id) || await get("SELECT id FROM companies WHERE id = ?", id)) id = `${id}-${Math.random().toString(36).slice(2, 5)}`;
  await run(
    "INSERT INTO companies (id, name, tagline, industry, profile, simulated, onboarded, controller, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
    id, input.name, input.about ?? "", "", JSON.stringify({ website: input.website ?? "", about: input.about ?? "", summary: input.about ?? "" }), 0, 0, input.controller?.trim() || "You", now(),
  );
  await addNode(id, { id: "co", type: "company", label: input.name, detail: input.about }, "confirmed", "you");
  if (input.about) await addNode(id, { id: "f-about", type: "fact", label: input.about.slice(0, 80), detail: input.about }, "confirmed", "you", "co", "is");
  await audit(id, "human:controller", "start_onboarding", id, { name: input.name, website: input.website });
  return id;
}

async function addNode(companyId: string, n: { id: string; type: string; label: string; detail?: string | null }, status: string, origin: string, linkTo?: string, label?: string) {
  await run("INSERT OR IGNORE INTO kg_nodes (id, company_id, type, label, detail, status, origin, created_at) VALUES (?,?,?,?,?,?,?,?)", n.id, companyId, n.type, n.label, n.detail ?? null, status, origin, now());
  if (linkTo && linkTo !== n.id) await run("INSERT OR IGNORE INTO kg_edges (company_id, src, dst, label) VALUES (?,?,?,?)", companyId, linkTo, n.id, label ?? "has");
}

/* ------------------------------------------------------------------ research */

export async function research(companyId: string) {
  const c = await get<any>("SELECT * FROM companies WHERE id = ?", companyId);
  const p = j<any>(c.profile, {});
  let text = "";
  if (p.website) {
    try {
      const url = /^https?:\/\//.test(p.website) ? p.website : `https://${p.website}`;
      const r = await fetch(url, { signal: AbortSignal.timeout(9000), headers: { "user-agent": "boa-onboarding/0.1" } });
      const html = await r.text();
      const title = html.match(/<title[^>]*>([^<]*)/i)?.[1] ?? "";
      const desc = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i)?.[1] ?? "";
      text = `${title}\n${desc}\n${html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")}`.slice(0, 6000);
    } catch {
      /* unreachable site */
    }
  }
  const out = await json(
    z.object({ industry: z.string().nullish(), summary: z.string().nullish(), facts: capped(z.preprocess(asObj("label"), z.object({ type: NodeType.catch("fact"), label: z.string(), detail: z.string().nullish() })), 10) }),
    `You research a company before a finance onboarding interview. From the text, infer industry, a one-sentence summary of how it makes and spends money, and up to 10 facts as typed entities. Only what the text supports. Shape: {"industry": "...", "summary": "...", "facts": [{"type": "process|vendor|customer|system|department|role|metric|fact", "label": "short name", "detail": "..."}]}`,
    JSON.stringify({ name: c.name, about: p.about, website: p.website, text }),
    700,
  );
  const inferred: any[] = [];
  if (out) {
    await run("UPDATE companies SET industry = ?, profile = ? WHERE id = ?", out.industry, JSON.stringify({ ...p, summary: out.summary, industry: out.industry }), companyId);
    for (const f of out.facts) {
      const id = `inf-${slug(f.label)}`;
      await addNode(companyId, { id, type: f.type, label: f.label, detail: f.detail ?? null }, "inferred", "research", "co", "inferred");
      inferred.push({ id, ...f });
    }
  } else if (text) {
    const title = text.split("\n")[0].trim();
    const desc = text.split("\n")[1]?.trim();
    if (desc || title) {
      await addNode(companyId, { id: "inf-site", type: "fact", label: (desc || title).slice(0, 80), detail: `From ${p.website}` }, "inferred", "research", "co", "inferred");
      inferred.push({ label: desc || title });
    }
  }
  await emit(companyId, { type: "changed" });
  return { inferred, summary: out?.summary ?? null, industry: out?.industry ?? null };
}

/* ------------------------------------------------------------------ data summary */

export async function dataSummary(companyId: string) {
  await loadRecords(companyId);
  const kinds = await all<{ kind: string; n: number }>("SELECT kind, COUNT(*) n FROM records WHERE company_id = ? GROUP BY kind", companyId);
  return kinds.map((k) => {
    const recs = records(companyId, k.kind).slice(0, 400);
    const party = ["provider", "vendor", "customer", "distributor", "society", "transporter", "counterparty"].find((f) => recs.some((r) => r.data[f]));
    const parties = party ? [...new Set(recs.map((r) => r.data[party]).filter(Boolean))].slice(0, 6) : [];
    return { kind: k.kind, label: CANONICAL[k.kind]?.label ?? k.kind, count: k.n, parties };
  });
}

/* ------------------------------------------------------------------ interview */

const BANK: { topic: string; q: (name: string) => string; chips: string[]; type: (typeof NODE_TYPES)[number]; link: string }[] = [
  { topic: "model", q: (n) => `In one line, what does ${n} do and how does money come in?`, chips: ["We sell software subscriptions", "We manufacture and sell products through distributors", "We sell API / usage-based services"], type: "process", link: "earns via" },
  { topic: "costs", q: () => "Where does most of the money go? Your top 3 cost lines.", chips: ["Cloud / GPU compute", "Raw materials and packaging", "Salaries and contractors"], type: "process", link: "spends on" },
  { topic: "systems", q: () => "Which systems hold your records today?", chips: ["Tally + Excel", "SAP + bank portal", "Zoho Books + Google Sheets"], type: "system", link: "records in" },
  { topic: "parties", q: () => "Who are your biggest vendors, suppliers or customers?", chips: ["AWS, Yotta, E2E", "Distributors in Gujarat and Maharashtra", "Five enterprise customers"], type: "vendor", link: "deals with" },
  { topic: "disagree", q: () => "Where do numbers disagree most often?", chips: ["Vendor invoices vs what we actually used", "Claims vs our sales data", "Bank vs ledger"], type: "process", link: "pain" },
  { topic: "approvals", q: () => "Who approves payments and disputes, and above what amount?", chips: ["The controller above ₹50,000", "CFO above ₹25 lakh", "Founders approve everything"], type: "role", link: "approved by" },
  { topic: "tax", q: () => "Any GST, TDS or compliance pain?", chips: ["Suppliers file GSTR-1 late", "TDS sections get mixed up", "MSME 45-day payments"], type: "process", link: "complies with" },
  { topic: "precedent", q: () => "Any judgement calls finance has made before that agents should follow?", chips: ["We ignore variances under ₹25,000", "We allow 5% grace on scheme claims", "We never pay before goods are received"], type: "policy", link: "follows" },
];

export async function nextQuestion(companyId: string) {
  const c = await get<any>("SELECT * FROM companies WHERE id = ?", companyId);
  const qa = await all<any>("SELECT role, content, meta FROM messages WHERE company_id = ? AND scope = 'onboarding' ORDER BY id", companyId);
  const asked = qa.filter((m) => m.role === "agent");
  const answered = qa.filter((m) => m.role === "user").length;
  if (asked.length > answered) {
    const last = asked[asked.length - 1];
    return { question: last.content, ...j<any>(last.meta, {}), done: false };
  }
  if (answered >= 9) return { done: true };
  const data = await dataSummary(companyId);
  const nodes = await all<any>("SELECT type, label, status FROM kg_nodes WHERE company_id = ?", companyId);
  let q: { question: string; chips: string[]; topic: string; level: "macro" | "micro"; done?: boolean | null } | null = null;
  if (llmEnabled()) {
    q = await json(
      z.object({ question: z.string(), chips: capped(z.string(), 4), topic: z.string().nullish().transform((t) => t ?? "general"), level: z.string().nullish().transform((l) => (l === "micro" ? "micro" : "macro") as "macro" | "micro"), done: z.boolean().nullish() }),
      `You interview a company's finance lead to build a knowledge graph and decide which finance agents to hire. Ask ONE short question at a time. Go breadth-first (business model, costs, revenue, systems, counterparties, approvals, tax/compliance, past judgement calls), then drill into the thinnest or riskiest area with micro questions. Use what the data already shows — refer to specific counterparties or record types found. Offer 3 short likely answers as chips. Set done=true when you have enough (max 9 questions). Questions asked so far: ${asked.length}.`,
      JSON.stringify({ company: c.name, profile: j(c.profile, {}), dataFound: data, graph: nodes.map((n) => `${n.type}:${n.label}${n.status === "inferred" ? " (unconfirmed)" : ""}`), transcript: qa.map((m) => `${m.role === "agent" ? "Q" : "A"}: ${m.content}`) }),
      400,
    );
    if (q?.done) return { done: true };
  }
  if (!q) {
    const item = BANK[asked.length];
    if (!item) return { done: true };
    let question = item.q(c.name);
    if (item.topic === "disagree" && data.length) {
      const TRIGGERS = ["gpu_invoice_line", "customer_invoice", "purchase_invoice", "scheme_claim", "milk_bill", "freight_invoice"];
      const top = data.filter((d) => d.parties.length && TRIGGERS.includes(d.kind)).slice(0, 2);
      if (top.length) question = `I found ${top.map((d) => `${d.count} ${d.label.toLowerCase()}s (${d.parties.slice(0, 3).join(", ")})`).join(" and ")}. ${question}`;
    }
    q = { question, chips: item.chips, topic: item.topic, level: asked.length < 5 ? "macro" : "micro" };
  }
  await run("INSERT INTO messages (company_id, scope, role, author, content, meta, created_at) VALUES (?,?,?,?,?,?,?)", companyId, "onboarding", "agent", "Onboarding agent", q.question, JSON.stringify({ chips: q.chips, topic: q.topic, level: q.level }), now());
  return { ...q, done: false, index: asked.length + 1 };
}

export async function answer(companyId: string, text: string) {
  const asked = await all<any>("SELECT content, meta FROM messages WHERE company_id = ? AND scope = 'onboarding' AND role = 'agent' ORDER BY id", companyId);
  const last = asked[asked.length - 1];
  const meta = j<any>(last?.meta, {});
  await run("INSERT INTO messages (company_id, scope, role, author, content, created_at) VALUES (?,?,?,?,?,?)", companyId, "onboarding", "user", "you", text, now());
  const before = new Set((await all<any>("SELECT id FROM kg_nodes WHERE company_id = ?", companyId)).map((n) => n.id));
  const existing = await all<any>("SELECT id, type, label FROM kg_nodes WHERE company_id = ?", companyId);
  const out = await json(
    z.object({
      nodes: capped(z.object({ id: z.coerce.string(), type: NodeType.catch("fact"), label: z.string(), detail: z.string().nullish() }).catch(null as never), 10).transform((a) => a.filter(Boolean)),
      edges: capped(z.preprocess(edgeIn, z.object({ src: z.coerce.string(), dst: z.coerce.string(), label: z.string().nullish().transform((l) => l ?? "related") })).catch(null as never), 14).transform((a) => a.filter(Boolean)),
      confirm: capped(z.string(), 20),
    }),
    `Extract a company knowledge graph update from an onboarding answer. Return new typed nodes (short labels, kebab-case ids) and edges connecting them to existing node ids (use "co" for the company). List ids of existing inferred nodes this answer confirms in confirm. Capture amounts and thresholds in policy/role node details. Shape: {"nodes": [{"id": "adani-wilmar", "type": "vendor", "label": "Adani Wilmar", "detail": "edible oil"}], "edges": [{"src": "co", "dst": "adani-wilmar", "label": "buys from"}], "confirm": []}. Node types: ${NODE_TYPES.join(", ")}.`,
    JSON.stringify({ question: last?.content, answer: text, existing }),
    800,
  );
  if (out) {
    for (const n of out.nodes) await addNode(companyId, { id: slug(n.id), type: n.type, label: n.label, detail: n.detail ?? null }, "confirmed", "interview");
    for (const e of out.edges) {
      const s = existing.find((x) => x.id === e.src) ? e.src : slug(e.src);
      const d = existing.find((x) => x.id === e.dst) ? e.dst : slug(e.dst);
      if (await get("SELECT id FROM kg_nodes WHERE company_id = ? AND id = ?", companyId, s) && await get("SELECT id FROM kg_nodes WHERE company_id = ? AND id = ?", companyId, d)) await run("INSERT OR IGNORE INTO kg_edges (company_id, src, dst, label) VALUES (?,?,?,?)", companyId, s, d, e.label);
    }
    for (const id of out.confirm ?? []) await run("UPDATE kg_nodes SET status = 'confirmed' WHERE company_id = ? AND id = ?", companyId, id);
  } else {
    await heuristicExtract(companyId, meta.topic ?? "fact", text);
  }
  // orphan nodes hang off the company
  for (const n of await all<any>("SELECT id FROM kg_nodes WHERE company_id = ? AND id != 'co' AND id NOT IN (SELECT dst FROM kg_edges WHERE company_id = ?) AND id NOT IN (SELECT src FROM kg_edges WHERE company_id = ?)", companyId, companyId, companyId))
    await run("INSERT OR IGNORE INTO kg_edges (company_id, src, dst, label) VALUES (?,?,?,?)", companyId, "co", n.id, "has");
  await emit(companyId, { type: "changed" });
  const added = (await all<any>("SELECT * FROM kg_nodes WHERE company_id = ?", companyId)).filter((n) => !before.has(n.id));
  return { added };
}

async function heuristicExtract(companyId: string, topic: string, text: string) {
  const item = BANK.find((b) => b.topic === topic);
  const type = item?.type ?? "fact";
  const hub = `t-${topic}`;
  const hubLabel = { model: "How money comes in", costs: "Where money goes", systems: "Systems of record", parties: "Key counterparties", disagree: "Where numbers disagree", approvals: "Approvals", tax: "Tax & compliance", precedent: "Past judgement calls" }[topic] ?? "Notes";
  await addNode(companyId, { id: hub, type: topic === "approvals" ? "role" : topic === "precedent" ? "policy" : "process", label: hubLabel }, "confirmed", "interview", "co", item?.link ?? "has");
  const parts = text.split(/,|;|\band\b|\n|\.(?:\s|$)/i).map((s) => s.trim()).filter((s) => s.length > 2 && s.length < 70).slice(0, 5);
  for (const p of parts.length ? parts : [text.slice(0, 70)]) await addNode(companyId, { id: `${topic}-${slug(p)}`, type, label: p, detail: text }, "confirmed", "interview", hub, item?.link ?? "has");
}

/* ------------------------------------------------------------------ team */

export async function proposeTeam(companyId: string) {
  await loadRecords(companyId);
  const c = await get<any>("SELECT * FROM companies WHERE id = ?", companyId);
  const data = await dataSummary(companyId);
  const kg = await all<any>("SELECT type, label, detail FROM kg_nodes WHERE company_id = ?", companyId);
  const transcript = (await all<any>("SELECT content FROM messages WHERE company_id = ? AND scope = 'onboarding' AND role = 'user'", companyId)).map((m) => m.content).join(" ");
  // which case kinds will actually occur, from the data
  const caseKinds = new Set<string>();
  for (const k of ["gpu_invoice_line", "customer_invoice", "purchase_invoice", "scheme_claim", "milk_bill", "freight_invoice"])
    for (const r of records(companyId, k).slice(0, 50)) {
      const t = triggerFor(companyId, r);
      if (t) caseKinds.add(t.kind);
    }
  const needed = new Set<string>(["steward", "controls_lead"]);
  caseKinds.forEach((k) => PIPELINES[k]?.forEach((role) => needed.add(role)));
  const blob = `${c.name} ${c.industry} ${j<any>(c.profile, {}).summary ?? ""} ${transcript} ${kg.map((n) => `${n.label} ${n.detail ?? ""}`).join(" ")}`.toLowerCase();
  const scored = ARCHETYPES.map((a) => {
    const hits = a.keywords.filter((k) => blob.includes(k));
    const fromData = needed.has(a.id);
    return { a, score: (fromData ? 10 : 0) + hits.length, hits, fromData };
  })
    .filter((x) => x.score > 0 || ["steward", "controls_lead"].includes(x.a.id))
    .sort((x, y) => y.score - x.score)
    .slice(0, 9);
  if (!scored.find((s) => s.a.id === "controls_lead")) scored.push({ a: ARCHETYPES.find((a) => a.id === "controls_lead")!, score: 0, hits: [], fromData: true });

  let reasons: Record<string, string> = {};
  const llm = await json(
    z.object({ agents: capped(z.preprocess((v: any) => (v && typeof v === "object" ? { id: v.id ?? v.role ?? v.archetype, name: v.name, reason: v.reason ?? v.why } : v), z.object({ id: z.coerce.string(), name: z.string().nullish(), reason: z.string() })).catch(null as never), 12).transform((a) => a.filter(Boolean)) }),
    `You form an autonomous finance agent team for a company. Given candidate roles, the data found and the interview, write a one-line reason per role that cites this company's specifics (counterparties, systems, pains). Optionally rename a role to fit the company. Keep ids unchanged. Shape: {"agents": [{"id": "<candidate id>", "name": "optional new name", "reason": "one line"}]}`,
    JSON.stringify({ company: c.name, candidates: scored.map((s) => ({ id: s.a.id, name: s.a.name, role: s.a.role })), data, interview: transcript.slice(0, 3000) }),
    700,
  );
  const names: Record<string, string> = {};
  if (llm?.agents.length) for (const x of llm.agents) { reasons[x.id] = x.reason; if (x.name) names[x.id] = x.name; }
  const sourceCount = (await all<any>("SELECT id FROM sources WHERE company_id = ?", companyId)).length;
  if (!llm?.agents.length)
    reasons = Object.fromEntries(
      scored.map((s) => {
        const d = data.find((x) => s.a.handles.some((h) => PIPELINES[h] && triggerKindOf(h) === x.kind));
        const why = s.a.id === "steward" ? `${data.length} record types across ${sourceCount} sources need reconciling` : s.a.id === "controls_lead" ? "Keeps the rulebook and turns your corrections into rules" : d ? `${d.count} ${d.label.toLowerCase()}s from ${d.parties.slice(0, 3).join(", ") || "your sources"}` : s.fromData ? "Needed to act on the cases your data will produce" : `You mentioned ${s.hits.slice(0, 3).join(", ")}`;
        return [s.a.id, why];
      }),
    );
  await run("DELETE FROM agents WHERE company_id = ?", companyId);
  const order = (id: string) => (id === "steward" ? -1 : id === "controls_lead" ? 98 : id === "liaison" || id === "credit_controller" ? 97 : 0);
  scored.sort((x, y) => order(x.a.id) - order(y.a.id));
  for (const [i, s] of scored.entries()) await addAgent(companyId, s.a.id, i, { name: names[s.a.id], reason: reasons[s.a.id] ?? s.a.role, approved: 0 });
  return (await all<any>("SELECT * FROM agents WHERE company_id = ? ORDER BY seat", companyId)).map((a) => ({ ...a, tools: j(a.tools, []), icon: ARCHETYPES.find((x) => x.id === a.archetype)?.icon, recommended: needed.has(a.archetype) || scored.find((s) => s.a.id === a.archetype)!.score > 0 }));
}

const triggerKindOf = (caseKind: string) =>
  ({ gpu_invoice: "gpu_invoice_line", api_billing: "customer_invoice", itc_risk: "purchase_invoice", three_way: "purchase_invoice", duplicate_invoice: "purchase_invoice", scheme_claim: "scheme_claim", milk_bill: "milk_bill", freight: "freight_invoice" })[caseKind];

/* ------------------------------------------------------------------ policies from history */

export async function minePolicies(companyId: string) {
  await loadRecords(companyId);
  const hist = records(companyId, "ledger_history").map((r) => r.data);
  const out: any[] = [];
  const byKind = new Map<string, any[]>();
  hist.forEach((h) => byKind.set(h.kind, [...(byKind.get(h.kind) ?? []), h]));
  for (const [kind, rows] of byKind) {
    const acc = rows.filter((r) => /accept/i.test(r.outcome)).map((r) => Number(r.variance));
    const dis = rows.filter((r) => /disput|reject/i.test(r.outcome)).map((r) => Number(r.variance));
    if (acc.length < 3) continue;
    const maxAcc = Math.max(...acc);
    const minDis = dis.length ? Math.min(...dis) : Infinity;
    if (maxAcc >= minDis) continue;
    const step = maxAcc > 100000 ? 25000 : 5000;
    const value = Math.min(Math.ceil(maxAcc / step) * step, minDis - 1);
    if (await get("SELECT id FROM policies WHERE company_id = ? AND key = ?", companyId, `${kind}:materiality`)) continue;
    const n = (await get<{ n: number }>("SELECT COUNT(*) n FROM policies WHERE company_id = ?", companyId))!.n;
    const id = `POL-${String(n + 1).padStart(3, "0")}`;
    const label = KIND_LABEL[kind] ?? kind;
    await run(
      "INSERT INTO policies (id, company_id, key, kind, title, description, params, status, origin, evidence, proposed_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
      id, companyId, `${kind}:materiality`, kind, `${label} cases: accept variances under ${inr(value)}`,
      `In your history, ${acc.length} variances up to ${inr(maxAcc)} were accepted${dis.length ? ` and ${dis.length} from ${inr(minDis)} up were disputed` : ""}. Accept variances below ${inr(value)} without disputing.`,
      JSON.stringify({ mode: "accept_below", value }), "PROPOSED", "onboarding",
      JSON.stringify([{ note: `${acc.length} accepted (max ${inr(maxAcc)}), ${dis.length} disputed${dis.length ? ` (min ${inr(minDis)})` : ""}` }]), `${companyId}:controls_lead`, now(),
    );
    out.push(id);
  }
  // precedents (past judgement calls) become corrections the Controls Lead can learn from
  for (const p of records(companyId, "precedent").map((r) => r.data)) {
    await run("INSERT OR IGNORE INTO corrections (id, company_id, work_item_id, kind, note, data, period, created_at) VALUES (?,?,?,?,?,?,?,?)", `CR-${p.ref}`, companyId, p.ref, p.kind, p.note, JSON.stringify({ type: p.type, value: Number(p.value) }), p.period, now());
  }
  return (await all<any>("SELECT * FROM policies WHERE company_id = ? ORDER BY created_at", companyId)).map((p) => ({ ...p, params: j(p.params, {}), evidence: j(p.evidence, []) }));
}

/* ------------------------------------------------------------------ finish */

export async function finish(companyId: string, agentIds: string[], policyIds: string[], controllerName?: string) {
  await run("UPDATE agents SET approved = 0 WHERE company_id = ?", companyId);
  for (const id of agentIds) await run("UPDATE agents SET approved = 1 WHERE company_id = ? AND id = ?", companyId, id);
  // the gateway's own needs: there is always a steward and a controls lead
  for (const must of ["steward", "controls_lead"]) if (!await get("SELECT id FROM agents WHERE company_id = ? AND archetype = ? AND approved = 1", companyId, must)) await addAgent(companyId, must, 99);
  for (const pid of policyIds) await run("UPDATE policies SET status = 'APPROVED', decided_by = 'human:controller' WHERE company_id = ? AND id = ?", companyId, pid);
  if (controllerName) await run("UPDATE companies SET controller = ? WHERE id = ?", controllerName, companyId);
  const c = await get<any>("SELECT * FROM companies WHERE id = ?", companyId);
  const p = j<any>(c.profile, {});
  const data = await dataSummary(companyId);
  await run("UPDATE companies SET onboarded = 1, profile = ? WHERE id = ?", JSON.stringify({ ...p, metricsTitle: "Records under watch", period: new Date().toLocaleDateString("en-IN", { month: "short", year: "numeric" }), metrics: undefined, asks: ["Where are we losing money?", "What needs my approval?", "Which source do you trust least?"], dataFound: data }), companyId);
  for (const s of await all<any>("SELECT id, name FROM sources WHERE company_id = ?", companyId)) await addNode(companyId, { id: `src-${slug(s.name)}`, type: "system", label: s.name, detail: "Connected source" }, "confirmed", "connector", "co", "records in");
  await audit(companyId, "human:controller", "finish_onboarding", companyId, { agents: agentIds, policies: policyIds });
  const created = await detect(companyId);
  await emit(companyId, { type: "changed" });
  return { created };
}

export async function summarizeText(companyId: string, text: string, name: string) {
  const out = await chat([{ role: "system", content: "Summarise this company document in 2 sentences for a finance onboarding: what it is and any amounts, parties, clauses or thresholds that matter." }, { role: "user", content: text.slice(0, 8000) }], { maxTokens: 160 });
  const label = out ?? text.replace(/\s+/g, " ").slice(0, 140);
  await addNode(companyId, { id: `doc-${slug(name)}`, type: "fact", label: name, detail: label }, "confirmed", "document", "co", "documented in");
  return label;
}
