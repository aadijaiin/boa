import { all, get, now, run, j } from "../db";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Rec = { id: number; kind: string; ext_id: string; source_id: string | null; data: any };

function row(r: any): Rec {
  return { id: r.id, kind: r.kind, ext_id: r.ext_id, source_id: r.source_id, data: j(r.data, {}) };
}

export function records(companyId: string, kind: string): Rec[] {
  return all("SELECT * FROM records WHERE company_id = ? AND kind = ? ORDER BY id", companyId, kind).map(row);
}

export function record(companyId: string, kind: string, extId: string): Rec | undefined {
  const r = get("SELECT * FROM records WHERE company_id = ? AND kind = ? AND ext_id = ?", companyId, kind, extId);
  return r ? row(r) : undefined;
}

export function find(companyId: string, kind: string, pred: (d: any) => boolean): Rec[] {
  return records(companyId, kind).filter((r) => pred(r.data));
}

export function sourceName(id: string | null) {
  if (!id) return "seed";
  return get<{ name: string }>("SELECT name FROM sources WHERE id = ?", id)?.name ?? id;
}

/** Idempotent upsert keyed on (company, kind, ext_id). Returns true if new. */
export function upsertRecord(companyId: string, sourceId: string | null, kind: string, extId: string, data: unknown) {
  const exists = get("SELECT id FROM records WHERE company_id = ? AND kind = ? AND ext_id = ?", companyId, kind, extId);
  if (exists) {
    run("UPDATE records SET data = ?, source_id = COALESCE(?, source_id) WHERE company_id = ? AND kind = ? AND ext_id = ?", JSON.stringify(data), sourceId, companyId, kind, extId);
    return false;
  }
  run("INSERT INTO records (company_id, source_id, kind, ext_id, data, created_at) VALUES (?,?,?,?,?,?)", companyId, sourceId, kind, extId, JSON.stringify(data), now());
  return true;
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
