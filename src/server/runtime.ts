/* eslint-disable @typescript-eslint/no-explicit-any */
import { z } from "zod";
import { inr } from "@/lib/format";
import { PIPELINES, KIND_LABEL, archetype } from "./archetypes";
import { audit } from "./audit";
import { emit } from "./bus";
import { all, batch, get, j, now, run, uid } from "./db";
import { check, gather, triggerFor, type Finding } from "./domain/checks";
import { loadRecords, records, upsertStmts, type Rec } from "./domain/records";
import { authorize, Denied, type Actor } from "./gateway";
import { chat, json } from "./llm";

export type WorkItem = {
  id: string; company_id: string; kind: string; title: string; subject: string; status: string; stage: number;
  amount: number; impact: number; owner: string | null; state: string; period: string | null; next_at: number;
  created_at: string; updated_at: string;
};
export type Agent = { id: string; company_id: string; archetype: string; name: string; role: string; reason: string | null; tools: string; color: string; seat: number; approved: number };
export type Policy = { id: string; company_id: string; key: string; kind: string; title: string; description: string; params: string; status: string; origin: string; evidence: string; version: number; created_at: string };

const SPEED = Number(process.env.BOA_SPEED ?? 1);
const dur = (base: number) => Math.round((base + Math.random() * 900) / SPEED);
const STAGE_MS: Record<string, number> = { steward: 1600, controls_lead: 1700, contract_analyst: 1900, liaison: 2000, credit_controller: 1800 };

/* ------------------------------------------------------------------ agents */

const FALLBACK: Record<string, string[]> = {
  contract_analyst: ["controls_lead"],
  liaison: ["credit_controller", "controls_lead"],
  credit_controller: ["liaison", "controls_lead"],
  steward: ["controls_lead"],
};

export async function agentsOf(companyId: string): Promise<Agent[]> {
  return await all<Agent>("SELECT * FROM agents WHERE company_id = ? AND approved = 1 ORDER BY seat", companyId);
}

export async function agentFor(companyId: string, role: string): Promise<Agent | null> {
  const team = await agentsOf(companyId);
  const hit = team.find((a) => a.archetype === role);
  if (hit) return hit;
  for (const f of FALLBACK[role] ?? ["ap_matcher", "controls_lead"]) {
    const a = team.find((x) => x.archetype === f);
    if (a) return a;
  }
  return team[0] ?? null;
}

const actorOf = (a: Agent | null): Actor => (a ? { id: a.id, kind: "agent", name: a.name } : { id: "system", kind: "system", name: "System" });

/* ------------------------------------------------------------------ steps */

async function addStep(wi: WorkItem, agent: Agent | null, card: string, title: string, summary: string, detail: unknown, tone = "ok") {
  const id = uid("ST");
  await run("INSERT INTO steps (id, company_id, work_item_id, agent_id, card, title, summary, detail, tone, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)", id, wi.company_id, wi.id, agent?.id ?? null, card, title, summary, JSON.stringify(detail ?? {}), tone, now());
  await emit(wi.company_id, { type: "step", agentId: agent?.id ?? null, workItemId: wi.id, title, card });
  return id;
}

async function handoff(wi: WorkItem, from: Agent | null, to: Agent | null, label: string) {
  if (!from || !to || from.id === to.id) return;
  await run("INSERT INTO handoffs (id, company_id, work_item_id, from_agent, to_agent, label, created_at) VALUES (?,?,?,?,?,?,?)", uid("HO"), wi.company_id, wi.id, from.id, to.id, label, now());
  await emit(wi.company_id, { type: "handoff", from: from.id, to: to.id, workItemId: wi.id, label });
}

async function save(wi: WorkItem, patch: Partial<WorkItem> & { stateObj?: any }) {
  const state = patch.stateObj ? JSON.stringify(patch.stateObj) : wi.state;
  const next = { ...wi, ...patch, state, updated_at: now() };
  await run(
    "UPDATE work_items SET status=?, stage=?, impact=?, owner=?, state=?, next_at=?, updated_at=? WHERE id=?",
    next.status, next.stage, next.impact, next.owner, next.state, next.next_at, next.updated_at, wi.id,
  );
  await emit(wi.company_id, { type: "changed" });
  return next as WorkItem;
}

/* ------------------------------------------------------------------ cases */

export function caseCode(companyId: string) {
  const fixed: Record<string, string> = { sarvam: "SV", amul: "AM" };
  if (fixed[companyId]) return fixed[companyId];
  const words = companyId.split("-").filter((w) => /^[a-z]/i.test(w));
  return (words.length > 1 ? words.map((w) => w[0]).join("").slice(0, 3) : companyId.replace(/[^a-z]/gi, "").slice(0, 3)).toUpperCase().padEnd(2, "X");
}

export async function nextWorkItemId(companyId: string) {
  const n = (await get<{ n: number }>("SELECT COUNT(*) AS n FROM work_items WHERE company_id = ?", companyId))!.n;
  let id = `${caseCode(companyId)}-${1001 + n}`;
  while (await get("SELECT id FROM work_items WHERE id = ?", id)) id = `${caseCode(companyId)}-${1001 + n + Math.floor(Math.random() * 900)}`;
  return id;
}

/** Create cases for any trigger record that does not have one yet. */
export async function detect(companyId: string) {
  const company = await get<{ onboarded: number }>("SELECT onboarded FROM companies WHERE id = ?", companyId);
  if (!company?.onboarded) return 0;
  await loadRecords(companyId);
  const seen = new Set((await all<{ rk: string }>("SELECT json_extract(subject, '$.rk') rk FROM work_items WHERE company_id = ?", companyId)).map((r) => r.rk));
  let created = 0;
  for (const kind of ["gpu_invoice_line", "customer_invoice", "purchase_invoice", "scheme_claim", "milk_bill", "freight_invoice"]) {
    for (const rec of records(companyId, kind)) {
      if (rec.data.__history) continue;
      const rk = `${rec.kind}:${rec.ext_id}`;
      if (seen.has(rk)) continue;
      const t = triggerFor(companyId, rec);
      if (!t) continue;
      seen.add(rk);
      await createWorkItem(companyId, t.kind, t.title, { ref: rec.ext_id, rk }, t.amount, t.period);
      created++;
    }
  }
  return created;
}

export async function createWorkItem(companyId: string, kind: string, title: string, subject: any, amount: number, period?: string) {
  const id = await nextWorkItemId(companyId);
  const first = await agentFor(companyId, PIPELINES[kind]?.[0] ?? "steward");
  await run(
    "INSERT INTO work_items (id, company_id, kind, title, subject, status, stage, amount, impact, owner, state, period, next_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    id, companyId, kind, title, JSON.stringify(subject), "QUEUED", 0, amount, 0, first?.id ?? null, "{}", period ?? null, Date.now() + dur(600), now(), now(),
  );
  await audit(companyId, "system", "open_case", id, { kind, title, amount });
  await emit(companyId, { type: "changed" });
  return id;
}

/* ------------------------------------------------------------------ policies */

export async function approvedPolicies(companyId: string, kind: string): Promise<(Policy & { p: any })[]> {
  return (await all<Policy>("SELECT * FROM policies WHERE company_id = ? AND status = 'APPROVED' AND (kind = ? OR kind = '*') ORDER BY created_at", companyId, kind)).map((p) => ({ ...p, p: j(p.params, {}) }));
}

type Decision = { mode: "close_clean" | "accept" | "auto" | "ask"; policy?: Policy; why: string; finding: Finding };

async function decide(companyId: string, wi: WorkItem, finding: Finding): Promise<Decision> {
  if (finding.clean) return { mode: "close_clean", why: "All sources agree.", finding };
  let f = finding;
  const pols = await approvedPolicies(companyId, wi.kind);
  for (const pol of pols) {
    const p = pol.p;
    if (p.mode === "grace_pct" && wi.kind === "scheme_claim") {
      const m = f.metrics;
      const allowed = Math.min(m.claimed, Math.floor(m.sold * (1 + p.value / 100)));
      const excess = m.claimed - allowed;
      if (excess <= 0) return { mode: "accept", policy: pol, why: `Within the ${p.value}% grace in ${pol.id}.`, finding: f };
      f = {
        ...f,
        impact: excess * m.rate,
        headline: `${excess.toLocaleString("en-IN")} of ${m.claimed.toLocaleString("en-IN")} cases are not supported after ${p.value}% grace`,
        proposal: { ...f.proposal!, amount: allowed * m.rate, text: `Issue credit note for ${allowed.toLocaleString("en-IN")} cases (${inr(allowed * m.rate)}) incl. ${p.value}% grace; reject ${excess.toLocaleString("en-IN")} cases (${inr(excess * m.rate)})` },
        metrics: { ...m, supported: allowed, excess },
        notes: [...(f.notes ?? []), `Applied ${pol.id}: ${p.value}% grace over DMS sales for van sales.`],
      };
      if (p.auto_limit && f.impact <= p.auto_limit) return { mode: "auto", policy: pol, why: `${pol.id} lets me settle with ${p.value}% grace up to ${inr(p.auto_limit)} without asking.`, finding: f };
    }
    if (p.mode === "accept_below" && f.impact <= p.value) return { mode: "accept", policy: pol, why: `${inr(f.impact)} is below the ${inr(p.value)} materiality limit in ${pol.id}; not worth disputing.`, finding: f };
    if (p.mode === "auto_execute_below" && f.impact <= p.value) return { mode: "auto", policy: pol, why: `${pol.id} lets me act on cases up to ${inr(p.value)} without asking.`, finding: f };
  }
  return { mode: "ask", why: `${inr(f.impact)} is above every auto-limit in the rulebook, so a person decides.`, finding: f };
}

async function explain(companyId: string, wi: WorkItem, f: Finding, decision: Decision) {
  const base = `${f.headline}. ${f.trusted} ${decision.why}`.trim();
  const out = await chat(
    [
      { role: "system", content: "You are a finance agent explaining a reconciliation decision to the company's controller. Write 2-3 plain sentences, cite the numbers and the source you trusted. Indian number formatting (lakh). No preamble." },
      { role: "user", content: JSON.stringify({ case: wi.title, kind: KIND_LABEL[wi.kind], headline: f.headline, rows: f.rows, trusted: f.trusted, decision: decision.why, proposal: f.proposal?.text, notes: f.notes }) },
    ],
    { maxTokens: 220 },
  );
  return out || base;
}

/* ------------------------------------------------------------------ advance */

/**
 * No background timer: serverless instances freeze between requests.
 * Every poll calls pump(), which syncs due feeds and advances due cases.
 * A short DB lease per case means two instances never run the same step.
 */
async function lease(key: string, ms: number) {
  const t = Date.now();
  const r = await run("INSERT INTO leases (key, until) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET until = excluded.until WHERE leases.until < ?", key, t + ms, t);
  return r.changes > 0;
}
const release = (key: string) => run("DELETE FROM leases WHERE key = ?", key);

export async function pump(companyId: string, budgetMs = 6000) {
  const end = Date.now() + budgetMs;
  await runFeeds(companyId, Date.now());
  while (Date.now() < end) {
    const due = await all<WorkItem>("SELECT * FROM work_items WHERE company_id = ? AND status IN ('QUEUED','WORKING') AND next_at <= ? ORDER BY next_at LIMIT 6", companyId, Date.now());
    if (!due.length) return;
    let moved = 0;
    await Promise.all(
      due.map(async (wi) => {
        const key = `wi:${wi.id}`;
        if (!(await lease(key, 30000))) return;
        try {
          const fresh = await get<WorkItem>("SELECT * FROM work_items WHERE id = ?", wi.id);
          if (!fresh || fresh.next_at !== wi.next_at || fresh.status !== wi.status || fresh.stage !== wi.stage) return;
          await loadRecords(wi.company_id);
          await advance(fresh);
          moved++;
        } catch (e) {
          console.error("[advance]", wi.id, e);
        } finally {
          await release(key);
        }
      }),
    );
    if (!moved) return;
  }
}

async function advance(wi: WorkItem) {
  const roles = PIPELINES[wi.kind];
  if (!roles) return await save(wi, { status: "DONE" });
  const st = j<any>(wi.state, {});
  const role = roles[wi.stage];
  const agent = await agentFor(wi.company_id, role);
  const subject = j<any>(wi.subject, {});

  if (wi.status === "QUEUED") {
    await emit(wi.company_id, { type: "toast", text: `Gathering sources`, agentId: agent?.id, workItemId: wi.id });
    return await save(wi, { status: "WORKING", owner: agent?.id ?? null, next_at: Date.now() + dur(STAGE_MS.steward) });
  }

  const goNext = async (w: WorkItem, label: string, stateObj: any) => {
    const nextRole = roles[w.stage + 1];
    if (!nextRole) return await save(w, { status: "DONE", owner: null, stateObj });
    const nextAgent = await agentFor(w.company_id, nextRole);
    await handoff(w, agent, nextAgent, label);
    await emit(w.company_id, { type: "toast", text: toastFor(nextRole), agentId: nextAgent?.id, workItemId: w.id });
    return await save(w, { stage: w.stage + 1, owner: nextAgent?.id ?? null, next_at: Date.now() + dur(STAGE_MS[nextRole] ?? 2200), stateObj });
  };

  if (role === "steward") {
    const sources = gather(wi.company_id, wi.kind, subject);
    const missing = sources.filter((s) => s.missing);
    await addStep(wi, agent, "sources", `Gathered ${sources.length - missing.length} of ${sources.length} sources`, missing.length ? `Missing: ${missing.map((m) => m.label).join(", ")}` : sources.map((s) => s.label).join(" · "), { sources }, missing.length ? "warn" : "ok");
    return await goNext(wi, "sources", { ...st, sources });
  }

  if (archetype(role)?.handles.includes(wi.kind)) {
    const f = check(wi.company_id, wi.kind, subject);
    await addStep(wi, agent, "findings", f.headline, f.verdict, { finding: f }, f.clean ? "ok" : "bad");
    const next = await save(wi, { impact: f.impact, stateObj: { ...st, finding: f } });
    if (f.clean) {
      await audit(wi.company_id, agent?.id ?? "system", "close_clean", wi.id, { verdict: f.verdict });
      return await save(next, { status: "DONE", owner: null, stateObj: { ...st, finding: f, resolution: "clean" } });
    }
    return await goNext(next, "findings", { ...st, finding: f });
  }

  if (role === "contract_analyst") {
    const f: Finding = st.finding;
    const summary = f.citations.length ? f.citations.map((c) => `${c.id} ${c.title}`).join(" · ") : "No contract clauses found; using the rulebook";
    await addStep(wi, agent, "contract", f.proposal ? `${f.proposal.label}: ${inr(f.proposal.amount)}` : "Checked contract", summary, { citations: f.citations, notes: f.notes, proposal: f.proposal });
    return await goNext(wi, "proposal", st);
  }

  if (role === "controls_lead") {
    if (st.decision && wi.status === "WORKING" && st.approvalDecided) {
      // resumed after a human decision
      return await goNext(wi, st.approvalDecided === "rejected" ? "closed" : "approved", st);
    }
    const d = await decide(wi.company_id, wi, st.finding);
    const explanation = await explain(wi.company_id, wi, d.finding, d);
    const stateObj = { ...st, finding: d.finding, decision: { mode: d.mode, policyId: d.policy?.id, why: d.why, explanation } };
    if (d.mode === "accept") {
      await addStep(wi, agent, "rule", `Accepted under ${d.policy!.id}`, d.why, { policy: d.policy, explanation });
      await audit(wi.company_id, agent!.id, "accept_variance", wi.id, { policyId: d.policy!.id, impact: d.finding.impact });
      return await save(wi, { status: "DONE", owner: null, impact: d.finding.impact, stateObj: { ...stateObj, resolution: "accepted" } });
    }
    if (d.mode === "auto") {
      await addStep(wi, agent, "rule", `Auto-approved under ${d.policy!.id}`, d.why, { policy: d.policy, explanation, proposal: d.finding.proposal });
      return await goNext(await save(wi, { impact: d.finding.impact }), "auto-approved", stateObj);
    }
    // ask a human
    try {
      await authorize(wi.company_id, actorOf(agent), "request_approval", wi.id, { amount: d.finding.proposal?.amount });
    } catch (e) {
      if (!(e instanceof Denied)) throw e;
    }
    const apId = uid("AP");
    await run("INSERT INTO approvals (id, company_id, work_item_id, requested_by, proposal, status, created_at) VALUES (?,?,?,?,?,?,?)", apId, wi.company_id, wi.id, agent?.id ?? "system", JSON.stringify(d.finding.proposal ?? {}), "pending", now());
    await addStep(wi, agent, "approval", `Needs your OK: ${d.finding.proposal?.label ?? "decision"}`, d.finding.proposal?.text ?? d.why, { explanation, proposal: d.finding.proposal, approvalId: apId }, "warn");
    await emit(wi.company_id, { type: "toast", text: `Needs your OK`, agentId: agent?.id, workItemId: wi.id });
    return await save(wi, { status: "NEEDS_YOU", owner: agent?.id ?? null, impact: d.finding.impact, stateObj: { ...stateObj, approvalId: apId } });
  }

  // executor: liaison / credit controller
  return execute(wi, agent, st);
}

const toastFor = (role: string) =>
  ({ steward: "Gathering sources", controls_lead: "Checking the rulebook", contract_analyst: "Reading the contract", liaison: "Drafting the message", credit_controller: "Posting the entry" })[role] ??
  `${archetype(role)?.name ?? "Agent"} checking`;

async function execute(wi: WorkItem, agent: Agent | null, st: any) {
  const f: Finding = st.finding;
  const p = f.proposal!;
  const company = (await get<{ name: string }>("SELECT name FROM companies WHERE id = ?", wi.company_id))!;
  const authz = st.approvalId ? { approvalId: st.approvalId } : st.decision?.policyId ? { policyId: st.decision.policyId } : {};
  const amount = st.adjusted?.amount ?? p.amount;
  try {
    await authorize(wi.company_id, actorOf(agent), "post_ledger", wi.id, { amount, ...authz, autoLimit: 0 });
    await authorize(wi.company_id, actorOf(agent), "send_message", wi.id, { to: p.counterparty, ...authz });
  } catch (e) {
    if (e instanceof Denied) {
      await addStep(wi, agent, "denied", "Blocked by the gateway", e.reason, {}, "bad");
      return await save(wi, { status: "DONE", owner: null, stateObj: { ...st, resolution: "blocked" } });
    }
    throw e;
  }
  const letter = await draftLetter(company.name, wi, f, amount, st.adjusted?.note, st.adjusted?.text);
  const entry = ledgerFor(p.action, amount, p.counterparty);
  await run("INSERT INTO ledger (company_id, work_item_id, entry, debit, credit, amount, memo, created_at) VALUES (?,?,?,?,?,?,?,?)", wi.company_id, wi.id, `JE-${7000 + (await get<{ n: number }>("SELECT COUNT(*) n FROM ledger"))!.n}`, entry.debit, entry.credit, amount, p.text, now());
  await addStep(wi, agent, "letter", `${cardTitle(p.action)} sent to ${p.counterparty}`, letter.subject, { letter, entry, amount }, "ok");
  await run("INSERT INTO messages (company_id, scope, role, author, content, meta, created_at) VALUES (?,?,?,?,?,?,?)", wi.company_id, `wi:${wi.id}`, "outbound", agent?.name ?? "agent", letter.body, JSON.stringify({ to: p.counterparty, subject: letter.subject }), now());
  return await save(wi, { status: "DONE", owner: null, stateObj: { ...st, resolution: "executed", executed: { amount, letter, entry } } });
}

const cardTitle = (a: string) => ({ dispute: "Dispute", supplementary_invoice: "Supplementary invoice", credit_note: "Credit note", hold_gst: "Payment advice", short_pay: "Debit note", block: "Payment block", partial_credit: "Credit note", top_up: "Payment" })[a] ?? "Message";

function ledgerFor(action: string, amount: number, cp: string) {
  switch (action) {
    case "dispute": return { debit: `Receivable — ${cp} (disputed)`, credit: "Compute expense" };
    case "supplementary_invoice": return { debit: `Accounts receivable — ${cp}`, credit: "API revenue" };
    case "credit_note": return { debit: "API revenue", credit: `Accounts receivable — ${cp}` };
    case "hold_gst": return { debit: "GST input credit (pending 2B)", credit: "Input credit available" };
    case "short_pay": return { debit: `Accounts payable — ${cp}`, credit: "Purchase variance" };
    case "block": return { debit: `Accounts payable — ${cp}`, credit: "Duplicate invoice reversal" };
    case "partial_credit": return { debit: "Trade scheme expense", credit: `Distributor — ${cp}` };
    case "top_up": return { debit: "Milk procurement", credit: `Accounts payable — ${cp}` };
  }
  return { debit: "Suspense", credit: `Accounts payable — ${cp}` };
}

async function draftLetter(companyName: string, wi: WorkItem, f: Finding, amount: number, note?: string, reworked?: string) {
  const p = f.proposal!;
  const subject = `${cardTitle(p.action)}: ${wi.title} — ${inr(amount)}`;
  const fallback = [
    `Dear ${p.counterparty} team,`,
    "",
    `${reworked ?? p.text.replace(inr(p.amount), inr(amount))}.`,
    "",
    ...f.rows.map((r) => `• ${r.label}: ${r.value}${r.delta ? ` (${r.delta})` : ""}`),
    "",
    f.citations.length ? `Basis: ${f.citations.map((c) => `${c.id} (${c.title})`).join("; ")}.` : "",
    note ? `Note from our controller: ${note}` : "",
    "",
    `Regards,\nFinance operations, ${companyName}`,
  ].filter((x) => x !== null).join("\n");
  const body = await chat(
    [
      { role: "system", content: `You write short, firm, polite finance emails for ${companyName}. Cite the evidence and clauses given. Max 140 words. No subject line, start with the greeting. The amount is ${inr(amount)}: write it exactly like that and never recompute or reformat any number from the evidence.` },
      { role: "user", content: JSON.stringify({ to: p.counterparty, action: reworked ?? p.label, amount: inr(amount), case: wi.title, evidence: f.rows, clauses: f.citations, note }) },
    ],
    { maxTokens: 320 },
  );
  // the money figure is the one thing the letter must get right: reject drafts that misstate it
  const digits = (x: string) => x.replace(/[^\d]/g, "");
  const ok = !!body && body.replace(/[₹,]/g, "").split(/[^\d]+/).some((t) => t === digits(inr(amount)));
  if (body && !ok) console.warn("[letter] draft dropped: amount mismatch");
  return { to: p.counterparty, subject, body: ok ? body! : fallback };
}

/* ------------------------------------------------------------------ human decisions */

const human = (name = "Controller"): Actor => ({ id: "human:controller", kind: "human", name });

export async function decideApproval(companyId: string, approvalId: string, decision: "approve" | "reject" | "yes_but", note: string) {
  const ap = await get<any>("SELECT * FROM approvals WHERE id = ? AND company_id = ?", approvalId, companyId);
  if (!ap || ap.status !== "pending") throw new Error("approval not pending");
  const wi = (await get<WorkItem>("SELECT * FROM work_items WHERE id = ?", ap.work_item_id))!;
  const st = j<any>(wi.state, {});
  await authorize(companyId, human(), "approve", wi.id, { requestedBy: ap.requested_by, decision, note });
  const status = decision === "reject" ? "rejected" : "approved";
  await run("UPDATE approvals SET status = ?, decided_by = ?, note = ?, decided_at = ? WHERE id = ?", status, "human:controller", note || null, now(), approvalId);
  const controls = await agentFor(companyId, "controls_lead");
  const f: Finding = st.finding;

  if (decision === "reject") {
    await addStep(wi, null, "human", "You rejected the proposal", note || "No reason given", { decision }, "bad");
    const c = await recordCorrection(companyId, wi, "reject", note, { impact: f.impact });
    await save(wi, { status: "DONE", owner: null, stateObj: { ...st, approvalDecided: "rejected", resolution: "rejected" } });
    if (c) await maybeLearn(companyId, wi.kind, c.type);
    return;
  }

  let adjusted: any = null;
  if (decision === "yes_but" && note) {
    adjusted = await reworkFromNote(companyId, wi, f, note);
    await addStep(wi, null, "human", "You said yes, but…", note, { decision }, "warn");
    await addStep(wi, controls, "rework", `Reworked: ${adjusted.summary}`, adjusted.why, { adjusted }, "ok");
    const c = await recordCorrection(companyId, wi, adjusted.type, note, adjusted);
    if (c) await maybeLearn(companyId, wi.kind, c.type);
  } else {
    await addStep(wi, null, "human", "You approved", note || f.proposal?.text || "", { decision }, "ok");
  }
  const impact = adjusted && f.proposal?.action === "partial_credit" ? Math.max(0, f.impact - (adjusted.amount - f.proposal.amount)) : adjusted && f.proposal?.action === "dispute" ? adjusted.amount : wi.impact;
  const w2 = await save(wi, { status: "WORKING", impact, next_at: Date.now() + dur(900), stateObj: { ...st, approvalDecided: "approved", adjusted } });
  // hand to executor
  const roles = PIPELINES[wi.kind];
  const execRole = roles[roles.length - 1];
  const exec = await agentFor(companyId, execRole);
  await handoff(w2, controls, exec, "approved");
  await save(w2, { stage: roles.length - 1, owner: exec?.id ?? null, next_at: Date.now() + dur(1800) });
}

async function reworkFromNote(companyId: string, wi: WorkItem, f: Finding, note: string) {
  const m = f.metrics;
  const schema = z.object({ type: z.string().transform((t) => (["grace_pct", "adjust_amount", "materiality"].includes(t) ? t : "other") as "grace_pct" | "adjust_amount" | "materiality" | "other"), value: z.coerce.number().nullish().catch(null), summary: z.string().nullish(), why: z.string().nullish() });
  const parsed = await json(
    schema,
    `A finance controller approved an agent's proposal "with a but". Classify the instruction. grace_pct = allow a percentage tolerance/grace; adjust_amount = use a specific rupee amount; materiality = ignore amounts below a threshold; other = anything else. value is the number (percent or rupees) or null.`,
    JSON.stringify({ proposal: f.proposal, metrics: m, note }),
    300,
  );
  const pct = note.match(/(\d+(?:\.\d+)?)\s*%/);
  const lakh = note.match(/(\d+(?:\.\d+)?)\s*(l|lakh|lac)\b/i);
  const rupees = note.match(/₹\s?([\d,]+(?:\.\d+)?)/);
  const type = parsed?.type ?? (pct ? "grace_pct" : lakh || rupees ? "adjust_amount" : "other");
  const value = parsed?.value ?? (pct ? Number(pct[1]) : lakh ? Number(lakh[1]) * 1e5 : rupees ? Number(rupees[1].replace(/,/g, "")) : null);
  let amount = f.proposal?.amount ?? 0;
  let text: string | undefined;
  let summary = parsed?.summary ?? "applied your note";
  let why = parsed?.why ?? `Following your instruction: "${note}".`;
  if (type === "grace_pct" && value != null && wi.kind === "scheme_claim") {
    const allowed = Math.min(m.claimed, Math.floor(m.sold * (1 + value / 100)));
    amount = allowed * m.rate;
    summary = `credit ${allowed.toLocaleString("en-IN")} cases (${value}% grace) = ${inr(amount)}`;
    text = `Issue credit note for ${allowed.toLocaleString("en-IN")} cases (${inr(amount)}) incl. ${value}% grace; reject ${(m.claimed - allowed).toLocaleString("en-IN")} cases (${inr((m.claimed - allowed) * m.rate)})`;
    why = `You allowed ${value}% grace over DMS sales. ${allowed.toLocaleString("en-IN")} cases are credited; ${(m.claimed - allowed).toLocaleString("en-IN")} are still rejected.`;
  } else if (type === "grace_pct" && value != null) {
    amount = Math.max(0, (f.proposal?.amount ?? 0) * (1 - value / 100));
    summary = `reduced by ${value}% to ${inr(amount)}`;
  } else if (type === "adjust_amount" && value != null) {
    amount = value;
    summary = `amount set to ${inr(amount)}`;
  }
  return { type, value, amount, summary, why, note, text };
}

/* ------------------------------------------------------------------ learning */

async function recordCorrection(companyId: string, wi: WorkItem, rawType: string, note: string, data: any) {
  let type = rawType;
  if (rawType === "reject" && /small|immaterial|not worth|too little|ignore|below/i.test(note)) type = "materiality";
  if (type === "other" || type === "reject") {
    await run("INSERT INTO corrections (id, company_id, work_item_id, kind, note, data, period, created_at) VALUES (?,?,?,?,?,?,?,?)", uid("CR"), companyId, wi.id, wi.kind, note || "rejected", JSON.stringify({ type, ...data }), wi.period, now());
    return null;
  }
  const id = uid("CR");
  await run("INSERT INTO corrections (id, company_id, work_item_id, kind, note, data, period, created_at) VALUES (?,?,?,?,?,?,?,?)", id, companyId, wi.id, wi.kind, note, JSON.stringify({ type, ...data }), wi.period, now());
  await audit(companyId, "human:controller", "correction", wi.id, { type, note });
  return { id, type };
}

/** Two corrections of the same shape → the Controls Lead proposes a general rule. */
export async function maybeLearn(companyId: string, kind: string, type: string) {
  const cs = (await all<any>("SELECT * FROM corrections WHERE company_id = ? AND kind = ? ORDER BY created_at", companyId, kind))
    .map((c) => ({ ...c, d: j<any>(c.data, {}) }))
    .filter((c) => c.d.type === type);
  if (cs.length < 2) return;
  const existing = await get("SELECT id FROM policies WHERE company_id = ? AND kind = ? AND json_extract(params, '$.mode') = ? AND status IN ('PROPOSED','APPROVED')", companyId, kind, type === "materiality" ? "accept_below" : type);
  if (existing) return;
  const controls = await agentFor(companyId, "controls_lead");
  let params: any;
  let title: string;
  let description: string;
  if (type === "grace_pct") {
    const vals = cs.map((c) => Number(c.d.value)).filter((v) => !Number.isNaN(v));
    const v = Math.min(...vals);
    params = { mode: "grace_pct", value: v, auto_limit: 200000 };
    title = `${KIND_LABEL[kind]}s: ${v}% grace, settle the rest automatically`;
    description = `You allowed ${vals.map((x) => `${x}%`).join(" and ")} grace on ${cs.length} past ${KIND_LABEL[kind].toLowerCase()}s. Apply ${v}% grace over recorded sales and credit the supported amount without asking when the rejected part is under ${inr(200000)}.`;
  } else if (type === "materiality") {
    const v = Math.ceil(Math.max(...cs.map((c) => Number(c.d.impact ?? 0))) / 1000) * 1000;
    params = { mode: "accept_below", value: v };
    title = `${KIND_LABEL[kind]}s: accept variances under ${inr(v)}`;
    description = `You rejected ${cs.length} disputes as too small. Accept variances below ${inr(v)} without disputing.`;
  } else {
    return;
  }
  const n = (await get<{ n: number }>("SELECT COUNT(*) n FROM policies WHERE company_id = ?", companyId))!.n;
  const id = `POL-${String(n + 1).padStart(3, "0")}`;
  try {
    await authorize(companyId, actorOf(controls), "propose_policy", id, { kind, params });
  } catch {
    return;
  }
  await run(
    "INSERT INTO policies (id, company_id, key, kind, title, description, params, status, origin, evidence, proposed_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
    id, companyId, `${kind}:${type}`, kind, title, description, JSON.stringify(params), "PROPOSED", "learned",
    JSON.stringify(cs.map((c) => ({ workItemId: c.work_item_id, note: c.note, period: c.period }))), controls?.id ?? null, now(),
  );
  await emit(companyId, { type: "toast", text: `Proposed a new rule ${id}`, agentId: controls?.id });
  await emit(companyId, { type: "changed" });
}

export async function decidePolicy(companyId: string, policyId: string, approve: boolean) {
  await authorize(companyId, human(), "approve", policyId, { policy: policyId });
  await run("UPDATE policies SET status = ?, decided_by = 'human:controller' WHERE id = ? AND company_id = ?", approve ? "APPROVED" : "REJECTED", policyId, companyId);
  await emit(companyId, { type: "changed" });
}

/* ------------------------------------------------------------------ feeds */

async function runFeeds(companyId: string, t: number) {
  const feeds = await all<any>("SELECT f.* FROM feeds f JOIN companies c ON c.id = f.company_id WHERE f.company_id = ? AND c.onboarded = 1 AND f.next_at <= ? AND f.position < f.total", companyId, t);
  for (const f of feeds) {
    // claim this batch; another instance may have taken it already
    const claimed = await run("UPDATE feeds SET position = position + 1, next_at = ? WHERE id = ? AND position = ?", t + f.every_ms, f.id, f.position);
    if (!claimed.changes) continue;
    const items = j<any[]>(f.payload, []);
    const rows = items[f.position] ?? [];
    await batch(rows.flatMap((r: any) => upsertStmts(f.company_id, r.source_id ?? null, r.kind, r.ext_id, r.data)));
    await audit(f.company_id, "system", "sync_feed", f.id, { batch: f.position + 1, records: rows.length });
    await detect(f.company_id);
  }
}

export type { Rec };
