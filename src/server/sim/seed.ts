import { ARCHETYPES, archetype } from "../archetypes";
import { audit } from "../audit";
import { emit } from "../bus";
import { db, get, now, run } from "../db";
import { upsertRecord } from "../domain/records";
import { COMPANIES, type CompanySeed } from "./companies";

const TABLES = ["sources", "records", "kg_nodes", "kg_edges", "agents", "work_items", "steps", "handoffs", "approvals", "policies", "corrections", "messages", "feeds", "ledger"];

export function wipeCompany(id: string) {
  const d = db();
  d.exec("INSERT OR REPLACE INTO meta (key, value) VALUES ('allow_reset', '1')");
  try {
    for (const t of TABLES) run(`DELETE FROM ${t} WHERE company_id = ?`, id);
    run("DELETE FROM audit_log WHERE company_id = ?", id);
    run("DELETE FROM companies WHERE id = ?", id);
  } finally {
    d.exec("DELETE FROM meta WHERE key = 'allow_reset'");
  }
}

export function addAgent(companyId: string, arch: string, seat: number, opts: { name?: string; role?: string; reason?: string; approved?: number } = {}) {
  const a = archetype(arch);
  if (!a) return null;
  const id = `${companyId}:${arch}`;
  run(
    "INSERT OR REPLACE INTO agents (id, company_id, archetype, name, role, reason, tools, color, seat, approved) VALUES (?,?,?,?,?,?,?,?,?,?)",
    id, companyId, arch, opts.name ?? a.name, opts.role ?? a.role, opts.reason ?? null, JSON.stringify(a.tools), a.color, seat, opts.approved ?? 1,
  );
  return id;
}

export function seedCompany(c: CompanySeed, opts: { feedStartMs?: number; feedEveryMs?: number } = {}) {
  wipeCompany(c.id);
  const t = now();
  run(
    "INSERT INTO companies (id, name, tagline, industry, profile, simulated, onboarded, controller, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
    c.id, c.name, c.tagline, c.industry, JSON.stringify({ ...c.profile, disclaimer: c.disclaimer }), 1, 1, c.controller, t,
  );
  for (const s of c.sources) run("INSERT INTO sources (id, company_id, type, name, meta, status, created_at) VALUES (?,?,?,?,?,?,?)", `${c.id}:${s.id}`, c.id, s.type, s.name, JSON.stringify({ detail: s.detail }), "synced", t);
  const sid = (s?: string) => (s ? `${c.id}:${s}` : null);
  for (const r of c.base) upsertRecord(c.id, sid(r.source), r.kind, r.ext_id, r.data);
  c.history.forEach((h, i) => upsertRecord(c.id, sid(c.sources.find((s) => s.type === "tally" || s.type === "postgres")?.id), "ledger_history", `H-${i + 1}`, { ref: `H-${i + 1}`, ...h, __history: true }));
  for (const s of c.sources) {
    const n = get<{ n: number }>("SELECT COUNT(*) n FROM records WHERE company_id = ? AND source_id = ?", c.id, `${c.id}:${s.id}`)!.n;
    run("UPDATE sources SET record_count = ? WHERE id = ?", n, `${c.id}:${s.id}`);
  }
  c.kg.nodes.forEach((n) => run("INSERT INTO kg_nodes (id, company_id, type, label, detail, status, origin, created_at) VALUES (?,?,?,?,?,?,?,?)", n.id, c.id, n.type, n.label, n.detail ?? null, "confirmed", "onboarding", t));
  c.kg.edges.forEach(([s, d, l]) => run("INSERT OR IGNORE INTO kg_edges (company_id, src, dst, label) VALUES (?,?,?,?)", c.id, s, d, l));
  c.agents.forEach((a, i) => addAgent(c.id, a.archetype, i, { name: a.name, role: a.role, reason: a.reason }));
  c.policies.forEach((p, i) =>
    run(
      "INSERT INTO policies (id, company_id, key, kind, title, description, params, status, origin, evidence, proposed_by, decided_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
      `POL-${String(i + 1).padStart(3, "0")}`, c.id, p.key, p.kind, p.title, p.description, JSON.stringify(p.params), p.status, p.origin, JSON.stringify(p.evidence), `${c.id}:controls_lead`, p.status === "APPROVED" ? "human:controller" : null, "2026-03-12T10:00:00.000Z",
    ),
  );
  for (const p of c.precedents) {
    run("INSERT INTO corrections (id, company_id, work_item_id, kind, note, data, period, created_at) VALUES (?,?,?,?,?,?,?,?)", `CR-${p.id}`, c.id, p.id, p.kind, p.note, JSON.stringify(p.data), p.period, "2026-03-18T09:30:00.000Z");
  }
  const start = Date.now() + (opts.feedStartMs ?? 2500);
  const srcOf = (b: { source?: string }[]) => b.map((r) => ({ ...r, source_id: sid(r.source) }));
  run(
    "INSERT INTO feeds (id, company_id, name, every_ms, next_at, position, total, payload) VALUES (?,?,?,?,?,?,?,?)",
    `${c.id}:live`, c.id, "Live sync · invoices, claims & bills", opts.feedEveryMs ?? 9000, start, 0, c.feed.length, JSON.stringify(c.feed.map(srcOf)),
  );
  audit(c.id, "system", "seed_company", c.id, { records: c.base.length, simulated: true });
  emit(c.id, { type: "changed" });
}

export function seedAll() {
  for (const c of COMPANIES) seedCompany(c);
}

export function ensureSeeded() {
  for (const c of COMPANIES) {
    if (!get("SELECT id FROM companies WHERE id = ?", c.id)) seedCompany(c);
  }
}

export { ARCHETYPES };
