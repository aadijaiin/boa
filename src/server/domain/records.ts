import { all, batch, get, now, j, type Stmt } from "../db";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Rec = { id: number; kind: string; ext_id: string; source_id: string | null; data: any };

function row(r: any): Rec {
  return { id: r.id, kind: r.kind, ext_id: r.ext_id, source_id: r.source_id, data: j(r.data, {}) };
}

/**
 * Checks read records synchronously from a per-company snapshot.
 * Call `await loadRecords(companyId)` before running them; it re-reads the DB,
 * so every serverless instance works from current data.
 */
type Snap = { byKind: Map<string, Rec[]>; sources: Map<string, string> };
type G = typeof globalThis & { __boaRecs?: Map<string, Snap> };
const snaps = () => ((globalThis as G).__boaRecs ??= new Map());

export async function loadRecords(companyId: string) {
  const [rows, srcs] = await Promise.all([
    all("SELECT * FROM records WHERE company_id = ? ORDER BY id", companyId),
    all<{ id: string; name: string }>("SELECT id, name FROM sources WHERE company_id = ?", companyId),
  ]);
  const byKind = new Map<string, Rec[]>();
  for (const r of rows) {
    const rec = row(r);
    if (!byKind.has(rec.kind)) byKind.set(rec.kind, []);
    byKind.get(rec.kind)!.push(rec);
  }
  snaps().set(companyId, { byKind, sources: new Map(srcs.map((x) => [x.id, x.name])) });
}

function snap(companyId: string): Snap {
  const s = snaps().get(companyId);
  if (!s) throw new Error(`records for ${companyId} not loaded`);
  return s;
}

export function records(companyId: string, kind: string): Rec[] {
  return snap(companyId).byKind.get(kind) ?? [];
}

export function record(companyId: string, kind: string, extId: string): Rec | undefined {
  return records(companyId, kind).find((r) => r.ext_id === extId);
}

export function find(companyId: string, kind: string, pred: (d: any) => boolean): Rec[] {
  return records(companyId, kind).filter((r) => pred(r.data));
}

export function sourceName(id: string | null) {
  if (!id) return "seed";
  for (const s of snaps().values()) {
    const n = s.sources.get(id);
    if (n) return n;
  }
  return id;
}

/** Idempotent upsert keyed on (company, kind, ext_id). Returns true if new. */
export async function upsertRecord(companyId: string, sourceId: string | null, kind: string, extId: string, data: unknown) {
  const exists = await get("SELECT id FROM records WHERE company_id = ? AND kind = ? AND ext_id = ?", companyId, kind, extId);
  await batch(upsertStmts(companyId, sourceId, kind, extId, data));
  snaps().delete(companyId);
  return !exists;
}

/** Same as upsertRecord but as batch statements (one round trip for many rows). */
export function upsertStmts(companyId: string, sourceId: string | null, kind: string, extId: string, data: unknown): Stmt[] {
  return [
    ["INSERT INTO records (company_id, source_id, kind, ext_id, data, created_at) VALUES (?,?,?,?,?,?) ON CONFLICT(company_id, kind, ext_id) DO UPDATE SET data = excluded.data, source_id = COALESCE(excluded.source_id, records.source_id)", companyId, sourceId, kind, extId, JSON.stringify(data), now()],
  ];
}

/** Canonical record kinds the agents understand, with their fields. */
export const CANONICAL: Record<string, { label: string; key: string; fields: string[] }> = {
  gpu_invoice_line: { label: "GPU invoice line", key: "line_id", fields: ["line_id", "invoice_no", "provider", "instance_id", "gpu_type", "gpus", "hours", "rate", "amount", "period", "contract_id"] },
  instance_lifecycle: { label: "Instance lifecycle", key: "instance_id", fields: ["instance_id", "provider", "provisioned_at", "terminated_at", "hours"] },
  provider_meter: { label: "Provider usage meter", key: "instance_id", fields: ["instance_id", "provider", "hours"] },
  job_log: { label: "Training job log", key: "job_id", fields: ["job_id", "instance_id", "team", "hours"] },
  contract: { label: "Contract", key: "contract_id", fields: ["contract_id", "counterparty", "title", "terms", "clauses"] },
  api_meter: { label: "API usage meter", key: "meter_id", fields: ["meter_id", "customer", "period", "tokens_m"] },
  customer_invoice: { label: "Customer invoice", key: "invoice_no", fields: ["invoice_no", "customer", "period", "tokens_m", "rate_per_m", "amount", "contract_id"] },
  purchase_invoice: { label: "Purchase invoice", key: "invoice_no", fields: ["invoice_no", "vendor", "gstin", "po_no", "date", "item", "qty", "unit_price", "taxable", "gst", "total", "msme"] },
  gstr2b: { label: "GSTR-2B line", key: "ref", fields: ["ref", "invoice_no", "gstin", "taxable", "gst"] },
  po: { label: "Purchase order", key: "po_no", fields: ["po_no", "vendor", "item", "qty", "unit_price"] },
  grn: { label: "Goods receipt", key: "grn_no", fields: ["grn_no", "po_no", "qty_received", "date"] },
  scheme_claim: { label: "Distributor scheme claim", key: "claim_no", fields: ["claim_no", "distributor", "scheme", "period", "cases_claimed", "rate_per_case", "amount"] },
  secondary_sales: { label: "Secondary sales (DMS)", key: "ref", fields: ["ref", "distributor", "scheme", "period", "cases_sold"] },
  milk_bill: { label: "Milk society bill", key: "bill_no", fields: ["bill_no", "society", "period", "litres", "fat", "snf", "amount", "contract_id"] },
  milk_quality: { label: "Milk quality test", key: "ref", fields: ["ref", "society", "period", "litres_received", "avg_fat", "avg_snf"] },
  freight_invoice: { label: "Freight invoice", key: "invoice_no", fields: ["invoice_no", "transporter", "period", "trips", "km", "rate_per_km", "surcharge", "amount", "contract_id"] },
  trip_log: { label: "Trip log", key: "trip_id", fields: ["trip_id", "transporter", "period", "km"] },
  ledger_history: { label: "Past payables", key: "ref", fields: ["ref", "vendor", "kind", "variance", "outcome", "period"] },
  precedent: { label: "Past judgement call", key: "ref", fields: ["ref", "kind", "note", "type", "value", "period", "title"] },
};
