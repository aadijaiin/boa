import { ARCHETYPES, archetype } from "../archetypes";
import { audit } from "../audit";
import { emit } from "../bus";
import { batch, get, now, run, type Stmt } from "../db";
import { upsertStmts } from "../domain/records";
import { COMPANIES, type CompanySeed } from "./companies";

const TABLES = ["sources", "records", "kg_nodes", "kg_edges", "agents", "work_items", "steps", "handoffs", "approvals", "policies", "corrections", "messages", "feeds", "ledger"];

export function wipeStmts(id: string): Stmt[] {
  return [
    ["INSERT OR REPLACE INTO meta (key, value) VALUES ('allow_reset', '1')"],
    ...TABLES.map((t): Stmt => [`DELETE FROM ${t} WHERE company_id = ?`, id]),
    ["DELETE FROM events WHERE company_id = ?", id],
    ["DELETE FROM audit_log WHERE company_id = ?", id],
    ["DELETE FROM companies WHERE id = ?", id],
    ["DELETE FROM meta WHERE key = 'allow_reset'"],
  ];
}

export async function wipeCompany(id: string) {
  await batch(wipeStmts(id));
}

export function agentStmt(companyId: string, arch: string, seat: number, opts: { name?: string; role?: string; reason?: string; approved?: number } = {}): Stmt | null {
  const a = archetype(arch);
  if (!a) return null;
  return [
    "INSERT OR REPLACE INTO agents (id, company_id, archetype, name, role, reason, tools, color, seat, approved) VALUES (?,?,?,?,?,?,?,?,?,?)",
    `${companyId}:${arch}`, companyId, arch, opts.name ?? a.name, opts.role ?? a.role, opts.reason ?? null, JSON.stringify(a.tools), a.color, seat, opts.approved ?? 1,
  ];
}

export async function addAgent(companyId: string, arch: string, seat: number, opts: { name?: string; role?: string; reason?: string; approved?: number } = {}) {
  const st = agentStmt(companyId, arch, seat, opts);
  if (!st) return null;
  await run(...st);
  return `${companyId}:${arch}`;
}

/** One atomic batch: wipe + all seed rows. Fast against a remote DB. */
export async function seedCompany(c: CompanySeed, opts: { feedStartMs?: number; feedEveryMs?: number } = {}) {
  const t = now();
  const q: Stmt[] = [...wipeStmts(c.id)];
  q.push([
    "INSERT INTO companies (id, name, tagline, industry, profile, simulated, onboarded, controller, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
    c.id, c.name, c.tagline, c.industry, JSON.stringify({ ...c.profile, disclaimer: c.disclaimer }), 1, 1, c.controller, t,
  ]);
  for (const s of c.sources) q.push(["INSERT INTO sources (id, company_id, type, name, meta, status, created_at) VALUES (?,?,?,?,?,?,?)", `${c.id}:${s.id}`, c.id, s.type, s.name, JSON.stringify({ detail: s.detail }), "synced", t]);
  const sid = (s?: string) => (s ? `${c.id}:${s}` : null);
  for (const r of c.base) q.push(...upsertStmts(c.id, sid(r.source), r.kind, r.ext_id, r.data));
  const histSrc = sid(c.sources.find((s) => s.type === "tally" || s.type === "postgres")?.id);
  c.history.forEach((h, i) => q.push(...upsertStmts(c.id, histSrc, "ledger_history", `H-${i + 1}`, { ref: `H-${i + 1}`, ...h, __history: true })));
  for (const s of c.sources) q.push(["UPDATE sources SET record_count = (SELECT COUNT(*) FROM records WHERE company_id = ? AND source_id = ?) WHERE id = ?", c.id, `${c.id}:${s.id}`, `${c.id}:${s.id}`]);
  c.kg.nodes.forEach((n) => q.push(["INSERT INTO kg_nodes (id, company_id, type, label, detail, status, origin, created_at) VALUES (?,?,?,?,?,?,?,?)", n.id, c.id, n.type, n.label, n.detail ?? null, "confirmed", "onboarding", t]));
  c.kg.edges.forEach(([s, d, l]) => q.push(["INSERT OR IGNORE INTO kg_edges (company_id, src, dst, label) VALUES (?,?,?,?)", c.id, s, d, l]));
  c.agents.forEach((a, i) => {
    const st = agentStmt(c.id, a.archetype, i, { name: a.name, role: a.role, reason: a.reason });
    if (st) q.push(st);
  });
  c.policies.forEach((p, i) =>
    q.push([
      "INSERT INTO policies (id, company_id, key, kind, title, description, params, status, origin, evidence, proposed_by, decided_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
      `POL-${String(i + 1).padStart(3, "0")}`, c.id, p.key, p.kind, p.title, p.description, JSON.stringify(p.params), p.status, p.origin, JSON.stringify(p.evidence), `${c.id}:controls_lead`, p.status === "APPROVED" ? "human:controller" : null, "2026-03-12T10:00:00.000Z",
    ]),
  );
  for (const p of c.precedents) {
    q.push(["INSERT INTO corrections (id, company_id, work_item_id, kind, note, data, period, created_at) VALUES (?,?,?,?,?,?,?,?)", `CR-${p.id}`, c.id, p.id, p.kind, p.note, JSON.stringify(p.data), p.period, "2026-03-18T09:30:00.000Z"]);
  }
  const start = Date.now() + (opts.feedStartMs ?? 2500);
  const srcOf = (b: { source?: string }[]) => b.map((r) => ({ ...r, source_id: sid(r.source) }));
  q.push([
    "INSERT INTO feeds (id, company_id, name, every_ms, next_at, position, total, payload) VALUES (?,?,?,?,?,?,?,?)",
    `${c.id}:live`, c.id, "Live sync · invoices, claims & bills", opts.feedEveryMs ?? 9000, start, 0, c.feed.length, JSON.stringify(c.feed.map(srcOf)),
  ]);
  await batch(q);
  await audit(c.id, "system", "seed_company", c.id, { records: c.base.length, simulated: true });
  await emit(c.id, { type: "changed" });
}

export async function seedAll() {
  for (const c of COMPANIES) await seedCompany(c);
}

type G = typeof globalThis & { __boaSeeded?: Promise<void> };

/** Seed missing demo companies once per instance; a lease stops two instances seeding at once. */
export function ensureSeeded() {
  const g = globalThis as G;
  g.__boaSeeded ??= (async () => {
    for (const c of COMPANIES) {
      if (await get("SELECT id FROM companies WHERE id = ?", c.id)) continue;
      const t = Date.now();
      const got = await run("INSERT INTO leases (key, until) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET until = excluded.until WHERE leases.until < ?", `seed:${c.id}`, t + 60000, t);
      if (!got.changes) continue;
      try {
        if (!(await get("SELECT id FROM companies WHERE id = ?", c.id))) await seedCompany(c);
      } finally {
        await run("DELETE FROM leases WHERE key = ?", `seed:${c.id}`);
      }
    }
  })().catch((e) => {
    g.__boaSeeded = undefined;
    throw e;
  });
  return g.__boaSeeded;
}

export { ARCHETYPES };
