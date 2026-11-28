/* eslint-disable @typescript-eslint/no-explicit-any */
import { archetype, KIND_LABEL } from "./archetypes";
import { all, get, j } from "./db";
import { llmLabel } from "./llm";
import { ensureRuntime, type WorkItem } from "./runtime";
import { ensureSeeded } from "./sim/seed";
import { companySeed } from "./sim/companies";

export function boot() {
  ensureSeeded();
  ensureRuntime();
}

export function companies() {
  return all<any>("SELECT id, name, tagline, industry, simulated, onboarded, created_at FROM companies ORDER BY created_at").map((c) => ({
    ...c,
    agents: get<{ n: number }>("SELECT COUNT(*) n FROM agents WHERE company_id = ? AND approved = 1", c.id)!.n,
    open: get<{ n: number }>("SELECT COUNT(*) n FROM work_items WHERE company_id = ? AND status != 'DONE'", c.id)!.n,
  }));
}

export function snapshot(companyId: string) {
  const company = get<any>("SELECT * FROM companies WHERE id = ?", companyId);
  if (!company) return null;
  const profile = j<any>(company.profile, {});
  const items = all<WorkItem>("SELECT * FROM work_items WHERE company_id = ? ORDER BY created_at DESC LIMIT 80", companyId);
  const agentsRaw = all<any>("SELECT * FROM agents WHERE company_id = ? AND approved = 1 ORDER BY seat", companyId);
  const doneBy = new Map(all<any>("SELECT agent_id, COUNT(*) n FROM steps WHERE company_id = ? GROUP BY agent_id", companyId).map((r) => [r.agent_id, r.n]));
  const cards = all<any>(
    "SELECT s.id, s.agent_id, s.work_item_id, s.card, s.title, s.summary, s.tone, s.created_at, w.title AS wi_title FROM steps s JOIN work_items w ON w.id = s.work_item_id WHERE s.company_id = ? AND s.agent_id IS NOT NULL ORDER BY s.created_at DESC LIMIT 200",
    companyId,
  );
  const agents = agentsRaw.map((a) => {
    const working = items.find((w) => w.owner === a.id && w.status === "WORKING");
    const waiting = items.filter((w) => w.owner === a.id && w.status === "NEEDS_YOU");
    const queued = items.filter((w) => w.owner === a.id && w.status === "QUEUED").length;
    return {
      id: a.id,
      archetype: a.archetype,
      name: a.name,
      role: a.role,
      reason: a.reason,
      color: a.color,
      icon: archetype(a.archetype)?.icon ?? "Bot",
      tools: j<string[]>(a.tools, []),
      status: working ? "working" : waiting.length ? "waiting" : queued ? "queued" : "idle",
      current: working ? { workItemId: working.id, title: working.title } : waiting[0] ? { workItemId: waiting[0].id, title: waiting[0].title } : null,
      done: doneBy.get(a.id) ?? 0,
      cards: cards.filter((c) => c.agent_id === a.id).slice(0, 6),
    };
  });
  const approvals = all<any>("SELECT a.*, w.title, w.kind, w.impact FROM approvals a JOIN work_items w ON w.id = a.work_item_id WHERE a.company_id = ? AND a.status = 'pending' ORDER BY a.created_at", companyId).map((a) => ({ ...a, proposal: j(a.proposal, {}) }));
  const policies = all<any>("SELECT * FROM policies WHERE company_id = ? ORDER BY created_at DESC", companyId).map((p) => ({ ...p, params: j(p.params, {}), evidence: j(p.evidence, []) }));
  const feeds = all<any>("SELECT id, name, every_ms, next_at, position, total FROM feeds WHERE company_id = ?", companyId);
  const sources = all<any>("SELECT id, type, name, status, record_count, meta FROM sources WHERE company_id = ? ORDER BY created_at", companyId).map((s) => ({ ...s, meta: j(s.meta, {}) }));
  const done = items.filter((w) => w.status === "DONE");
  const resolution = (w: WorkItem) => j<any>(w.state, {}).resolution as string | undefined;
  const protectedAmt = done.filter((w) => resolution(w) === "executed").reduce((a, w) => a + w.impact, 0);
  const seed = companySeed(companyId);
  return {
    company: { id: company.id, name: company.name, tagline: company.tagline, industry: company.industry, controller: company.controller, simulated: !!company.simulated, onboarded: !!company.onboarded, profile },
    llm: llmLabel(),
    agents,
    workItems: items.map((w) => ({
      id: w.id, kind: w.kind, kindLabel: KIND_LABEL[w.kind] ?? w.kind, title: w.title, status: w.status, amount: w.amount, impact: w.impact, owner: w.owner,
      resolution: resolution(w), period: w.period, created_at: w.created_at, updated_at: w.updated_at,
      headline: j<any>(w.state, {}).finding?.headline ?? null,
    })),
    approvals,
    policies,
    links: all<{ from_agent: string; to_agent: string; n: number; last: string }>("SELECT from_agent, to_agent, COUNT(*) n, MAX(created_at) last FROM handoffs WHERE company_id = ? GROUP BY from_agent, to_agent", companyId),
    feeds,
    sources,
    scenarios: (seed?.scenarios ?? []).map((s) => ({ id: s.id, title: s.title, description: s.description })),
    stats: {
      protected: protectedAmt,
      open: items.filter((w) => w.status !== "DONE").length,
      done: done.length,
      clean: done.filter((w) => resolution(w) === "clean").length,
      needsYou: approvals.length + policies.filter((p) => p.status === "PROPOSED").length,
      kgNodes: get<{ n: number }>("SELECT COUNT(*) n FROM kg_nodes WHERE company_id = ?", companyId)!.n,
      records: get<{ n: number }>("SELECT COUNT(*) n FROM records WHERE company_id = ?", companyId)!.n,
    },
  };
}

export function workItemDetail(companyId: string, id: string) {
  const w = get<WorkItem>("SELECT * FROM work_items WHERE company_id = ? AND id = ?", companyId, id);
  if (!w) return null;
  const steps = all<any>("SELECT s.*, a.name AS agent_name, a.color AS agent_color, a.archetype FROM steps s LEFT JOIN agents a ON a.id = s.agent_id WHERE s.work_item_id = ? ORDER BY s.created_at", id).map((s) => ({ ...s, detail: j(s.detail, {}) }));
  const approvals = all<any>("SELECT * FROM approvals WHERE work_item_id = ? ORDER BY created_at", id).map((a) => ({ ...a, proposal: j(a.proposal, {}) }));
  const handoffs = all<any>("SELECT * FROM handoffs WHERE work_item_id = ? ORDER BY created_at", id);
  const messages = all<any>("SELECT * FROM messages WHERE company_id = ? AND scope = ? ORDER BY id", companyId, `wi:${id}`).map((m) => ({ ...m, meta: j(m.meta, {}) }));
  const audit = all<any>("SELECT seq, actor, action, allowed, reason, hash, created_at FROM audit_log WHERE company_id = ? AND target = ? ORDER BY seq", companyId, id);
  return { ...w, kindLabel: KIND_LABEL[w.kind] ?? w.kind, subject: j(w.subject, {}), state: j<any>(w.state, {}), steps, approvals, handoffs, messages, audit };
}

export function graph(companyId: string) {
  const nodes = all<any>("SELECT * FROM kg_nodes WHERE company_id = ? ORDER BY created_at", companyId);
  const edges = all<any>("SELECT * FROM kg_edges WHERE company_id = ?", companyId);
  return { nodes, edges };
}

export function auditLog(companyId: string, limit = 300) {
  return all<any>("SELECT * FROM audit_log WHERE company_id = ? ORDER BY seq DESC LIMIT ?", companyId, limit).map((r) => ({ ...r, payload: j(r.payload, {}) }));
}
