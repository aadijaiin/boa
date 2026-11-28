import { all, get, run } from "./db";

export type BusEvent =
  | { type: "changed"; scope?: string }
  | { type: "handoff"; from: string; to: string; workItemId: string; label: string }
  | { type: "step"; agentId: string | null; workItemId: string; title: string; card: string }
  | { type: "toast"; text: string; agentId?: string; workItemId?: string }
  | { type: "onboarding"; phase: string; data?: unknown };

/**
 * Events live in the database, not in memory, so every serverless instance
 * sees the same stream. Clients poll with the last id they saw.
 */
export async function emit(companyId: string, ev: BusEvent) {
  await run("INSERT INTO events (company_id, ev, at) VALUES (?,?,?)", companyId, JSON.stringify(ev), Date.now());
}

export async function eventsAfter(companyId: string, after: number) {
  const rows = await all<{ id: number; ev: string }>("SELECT id, ev FROM events WHERE company_id = ? AND id > ? ORDER BY id LIMIT 200", companyId, after);
  return rows.map((r) => ({ id: r.id, ...(JSON.parse(r.ev) as BusEvent) }));
}

export async function lastEventId(companyId: string) {
  return (await get<{ id: number | null }>("SELECT MAX(id) id FROM events WHERE company_id = ?", companyId))?.id ?? 0;
}

export async function pruneEvents() {
  await run("DELETE FROM events WHERE at < ?", Date.now() - 10 * 60 * 1000);
}
