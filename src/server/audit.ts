import crypto from "node:crypto";
import { all, get, now, run } from "./db";

export type AuditEntry = {
  seq: number;
  company_id: string;
  actor: string;
  action: string;
  target: string | null;
  allowed: number;
  reason: string | null;
  payload: string;
  prev_hash: string;
  hash: string;
  created_at: string;
};

const GENESIS = "0".repeat(64);

function digest(prev: string, e: Omit<AuditEntry, "seq" | "hash" | "prev_hash">) {
  return crypto
    .createHash("sha256")
    .update([prev, e.company_id, e.actor, e.action, e.target ?? "", e.allowed, e.reason ?? "", e.payload, e.created_at].join("|"))
    .digest("hex");
}

/** Append-only, hash-chained per company. Denied attempts are recorded too. */
export function audit(companyId: string, actor: string, action: string, target: string | null, payload: unknown, allowed = true, reason: string | null = null) {
  const last = get<{ hash: string }>("SELECT hash FROM audit_log WHERE company_id = ? ORDER BY seq DESC LIMIT 1", companyId);
  const prev = last?.hash ?? GENESIS;
  const entry = { company_id: companyId, actor, action, target, allowed: allowed ? 1 : 0, reason, payload: JSON.stringify(payload ?? {}), created_at: now() };
  const hash = digest(prev, entry);
  run(
    "INSERT INTO audit_log (company_id, actor, action, target, allowed, reason, payload, prev_hash, hash, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
    entry.company_id, entry.actor, entry.action, entry.target, entry.allowed, entry.reason, entry.payload, prev, hash, entry.created_at,
  );
  return hash;
}

export function verifyChain(companyId: string) {
  const rows = all<AuditEntry>("SELECT * FROM audit_log WHERE company_id = ? ORDER BY seq", companyId);
  let prev = GENESIS;
  for (const r of rows) {
    if (r.prev_hash !== prev) return { ok: false, count: rows.length, brokenAt: r.seq };
    const h = digest(prev, r);
    if (h !== r.hash) return { ok: false, count: rows.length, brokenAt: r.seq };
    prev = r.hash;
  }
  return { ok: true, count: rows.length, head: prev };
}
