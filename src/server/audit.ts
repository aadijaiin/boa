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

let queue: Promise<unknown> = Promise.resolve();

/** Append-only, hash-chained per company. Denied attempts are recorded too.
 *  UNIQUE(company_id, prev_hash) means two writers can't both extend the same head:
 *  the loser re-reads the head and retries. A local queue avoids most retries. */
export function audit(companyId: string, actor: string, action: string, target: string | null, payload: unknown, allowed = true, reason: string | null = null): Promise<string> {
  const job = queue.then(() => append(companyId, actor, action, target, payload, allowed, reason));
  queue = job.catch(() => {});
  return job;
}

async function append(companyId: string, actor: string, action: string, target: string | null, payload: unknown, allowed: boolean, reason: string | null) {
  for (let attempt = 0; ; attempt++) {
    const last = await get<{ hash: string }>("SELECT hash FROM audit_log WHERE company_id = ? ORDER BY seq DESC LIMIT 1", companyId);
    const prev = last?.hash ?? GENESIS;
    const entry = { company_id: companyId, actor, action, target, allowed: allowed ? 1 : 0, reason, payload: JSON.stringify(payload ?? {}), created_at: now() };
    const hash = digest(prev, entry);
    try {
      await run(
        "INSERT INTO audit_log (company_id, actor, action, target, allowed, reason, payload, prev_hash, hash, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
        entry.company_id, entry.actor, entry.action, entry.target, entry.allowed, entry.reason, entry.payload, prev, hash, entry.created_at,
      );
      return hash;
    } catch (e) {
      if (attempt >= 6 || !/UNIQUE|constraint/i.test(String((e as Error).message))) throw e;
      await new Promise((r) => setTimeout(r, 15 * (attempt + 1)));
    }
  }
}

export async function verifyChain(companyId: string) {
  const rows = await all<AuditEntry>("SELECT * FROM audit_log WHERE company_id = ? ORDER BY seq", companyId);
  let prev = GENESIS;
  for (const r of rows) {
    if (r.prev_hash !== prev) return { ok: false, count: rows.length, brokenAt: r.seq };
    const h = digest(prev, r);
    if (h !== r.hash) return { ok: false, count: rows.length, brokenAt: r.seq };
    prev = r.hash;
  }
  return { ok: true, count: rows.length, head: prev };
}
