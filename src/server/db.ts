import { createClient, type Client, type InStatement, type InValue } from "@libsql/client";
import fs from "node:fs";
import path from "node:path";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS companies (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, tagline TEXT, industry TEXT,
  profile TEXT NOT NULL DEFAULT '{}', simulated INTEGER NOT NULL DEFAULT 1,
  onboarded INTEGER NOT NULL DEFAULT 0, controller TEXT NOT NULL DEFAULT 'You',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sources (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, type TEXT NOT NULL, name TEXT NOT NULL,
  meta TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'new', cursor TEXT,
  record_count INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS records (
  id INTEGER PRIMARY KEY AUTOINCREMENT, company_id TEXT NOT NULL, source_id TEXT,
  kind TEXT NOT NULL, ext_id TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL,
  UNIQUE(company_id, kind, ext_id)
);
CREATE INDEX IF NOT EXISTS rec_kind ON records(company_id, kind);
CREATE TABLE IF NOT EXISTS kg_nodes (
  id TEXT NOT NULL, company_id TEXT NOT NULL, type TEXT NOT NULL, label TEXT NOT NULL,
  detail TEXT, status TEXT NOT NULL DEFAULT 'confirmed', origin TEXT NOT NULL DEFAULT 'interview',
  created_at TEXT NOT NULL, PRIMARY KEY(company_id, id)
);
CREATE TABLE IF NOT EXISTS kg_edges (
  company_id TEXT NOT NULL, src TEXT NOT NULL, dst TEXT NOT NULL, label TEXT NOT NULL,
  PRIMARY KEY(company_id, src, dst, label)
);
CREATE TABLE IF NOT EXISTS agents (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, archetype TEXT NOT NULL, name TEXT NOT NULL,
  role TEXT NOT NULL, reason TEXT, tools TEXT NOT NULL, color TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'idle', current TEXT, done INTEGER NOT NULL DEFAULT 0,
  seat INTEGER NOT NULL DEFAULT 0, approved INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS work_items (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL,
  subject TEXT NOT NULL, status TEXT NOT NULL, stage INTEGER NOT NULL DEFAULT 0,
  amount REAL NOT NULL DEFAULT 0, impact REAL NOT NULL DEFAULT 0, owner TEXT,
  state TEXT NOT NULL DEFAULT '{}', period TEXT, next_at INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS wi_company ON work_items(company_id, status);
CREATE TABLE IF NOT EXISTS steps (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, work_item_id TEXT NOT NULL, agent_id TEXT,
  card TEXT NOT NULL, title TEXT NOT NULL, summary TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '{}',
  tone TEXT NOT NULL DEFAULT 'ok', created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS steps_wi ON steps(work_item_id);
CREATE TABLE IF NOT EXISTS handoffs (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, work_item_id TEXT NOT NULL,
  from_agent TEXT NOT NULL, to_agent TEXT NOT NULL, label TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS approvals (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, work_item_id TEXT NOT NULL,
  requested_by TEXT NOT NULL, proposal TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
  decided_by TEXT, note TEXT, created_at TEXT NOT NULL, decided_at TEXT
);
CREATE TABLE IF NOT EXISTS policies (
  id TEXT NOT NULL, company_id TEXT NOT NULL, key TEXT NOT NULL, kind TEXT NOT NULL,
  title TEXT NOT NULL, description TEXT NOT NULL, params TEXT NOT NULL, status TEXT NOT NULL,
  origin TEXT NOT NULL, evidence TEXT NOT NULL DEFAULT '[]', version INTEGER NOT NULL DEFAULT 1,
  proposed_by TEXT, decided_by TEXT, created_at TEXT NOT NULL, PRIMARY KEY(company_id, id)
);
CREATE TABLE IF NOT EXISTS corrections (
  id TEXT NOT NULL, company_id TEXT NOT NULL, work_item_id TEXT NOT NULL, kind TEXT NOT NULL,
  note TEXT NOT NULL, data TEXT NOT NULL, period TEXT, created_at TEXT NOT NULL, PRIMARY KEY(company_id, id)
);
CREATE TABLE IF NOT EXISTS audit_log (
  seq INTEGER PRIMARY KEY AUTOINCREMENT, company_id TEXT NOT NULL, actor TEXT NOT NULL,
  action TEXT NOT NULL, target TEXT, allowed INTEGER NOT NULL, reason TEXT,
  payload TEXT NOT NULL, prev_hash TEXT NOT NULL, hash TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit_log BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit_log WHEN (SELECT value FROM meta WHERE key='allow_reset') IS NULL BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, company_id TEXT NOT NULL, scope TEXT NOT NULL,
  role TEXT NOT NULL, author TEXT, content TEXT NOT NULL, meta TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS feeds (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, name TEXT NOT NULL, every_ms INTEGER NOT NULL,
  next_at INTEGER NOT NULL, position INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL, payload TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT, company_id TEXT NOT NULL, work_item_id TEXT, entry TEXT NOT NULL,
  debit TEXT NOT NULL, credit TEXT NOT NULL, amount REAL NOT NULL, memo TEXT, created_at TEXT NOT NULL
);
`;

const EVENTS = `
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, company_id TEXT NOT NULL, ev TEXT NOT NULL, at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS events_company ON events (company_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS audit_chain ON audit_log (company_id, prev_hash);
CREATE TABLE IF NOT EXISTS leases (key TEXT PRIMARY KEY, until INTEGER NOT NULL);
`;

const META = `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);`;

type G = typeof globalThis & { __boaDb?: Promise<Client> };

/** Turso (libSQL) when TURSO_DATABASE_URL is set, else a local SQLite file. Same SQL either way. */
function dbUrl() {
  if (process.env.TURSO_DATABASE_URL) return process.env.TURSO_DATABASE_URL;
  const file = process.env.BOA_DB || (process.env.VERCEL ? "/tmp/boa.db" : path.join(process.cwd(), "data", "boa.db"));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return `file:${file}`;
}

async function open(): Promise<Client> {
  const url = dbUrl();
  const c = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  if (url.startsWith("file:")) await c.execute("PRAGMA busy_timeout = 5000");
  await c.executeMultiple(META + SCHEMA + EVENTS);
  return c;
}

export function db(): Promise<Client> {
  const g = globalThis as G;
  if (!g.__boaDb) g.__boaDb = open().catch((e) => {
    g.__boaDb = undefined;
    throw e;
  });
  return g.__boaDb;
}

export const now = () => new Date().toISOString();

export function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export function j<T = unknown>(s: string | null | undefined, fallback: T): T {
  if (!s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const clean = (params: any[]): InValue[] => params.map((p) => (p === undefined ? null : typeof p === "boolean" ? (p ? 1 : 0) : p));
const plain = <T>(rows: any[], cols: string[]) => rows.map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]])) as T);

export async function all<T = any>(sql: string, ...params: any[]): Promise<T[]> {
  const r = await (await db()).execute({ sql, args: clean(params) });
  return plain<T>(r.rows as any[], r.columns);
}
export async function get<T = any>(sql: string, ...params: any[]): Promise<T | undefined> {
  return (await all<T>(sql, ...params))[0];
}
export async function run(sql: string, ...params: any[]) {
  const r = await (await db()).execute({ sql, args: clean(params) });
  return { changes: r.rowsAffected, lastInsertRowid: r.lastInsertRowid };
}
export type Stmt = [string, ...any[]];
/** Several writes in one round trip, atomically. */
export async function batch(stmts: Stmt[]) {
  if (!stmts.length) return;
  const list: InStatement[] = stmts.map(([sql, ...args]) => ({ sql, args: clean(args) }));
  await (await db()).batch(list, "write");
}
