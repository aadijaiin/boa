/* eslint-disable @typescript-eslint/no-explicit-any */
import Papa from "papaparse";
import { z } from "zod";
import { audit } from "./audit";
import { emit } from "./bus";
import { all as allRows, get, j, now, run } from "./db";
import { CANONICAL, upsertRecord } from "./domain/records";
import { json } from "./llm";

export type Table = { name: string; columns: string[]; rows: Record<string, any>[]; total: number };
export type Mapping = { kind: string | null; fieldMap: Record<string, string>; confidence: number; by: "llm" | "heuristic" | "native" };
export type Profile = {
  table: string;
  rows: number;
  columns: string[];
  sample: Record<string, any>[];
  mapping: Mapping;
  issues: string[];
  imported: number;
};

/* ------------------------------------------------------------------ readers */

export async function readFile(name: string, buf: Buffer): Promise<{ type: string; tables: Table[]; text?: string }> {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  if (ext === "csv" || ext === "tsv") return { type: "csv", tables: [csvTable(name, buf.toString("utf8"))] };
  if (ext === "xlsx" || ext === "xls") {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(buf, { type: "buffer" });
    return {
      type: "xlsx",
      tables: wb.SheetNames.map((s) => {
        const rows = XLSX.utils.sheet_to_json<Record<string, any>>(wb.Sheets[s], { defval: "" });
        return { name: `${name} › ${s}`, columns: rows[0] ? Object.keys(rows[0]) : [], rows, total: rows.length };
      }),
    };
  }
  if (ext === "json") {
    const data = JSON.parse(buf.toString("utf8"));
    const arr = Array.isArray(data) ? data : Array.isArray(data.records) ? data.records : [data];
    const kindHint = !Array.isArray(data) ? data.kind : undefined;
    const rows = arr.map((r: any) => (kindHint ? { __kind: kindHint, ...r } : r));
    return { type: "json", tables: [{ name, columns: rows[0] ? Object.keys(rows[0]) : [], rows, total: rows.length }] };
  }
  if (ext === "xml") return { type: "tally", tables: [await tallyTable(name, buf.toString("utf8"))] };
  if (ext === "pdf") {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await extractText(pdf, { mergePages: true });
    return { type: "pdf", tables: [], text: String(text).slice(0, 20000) };
  }
  return { type: "text", tables: [], text: buf.toString("utf8").slice(0, 20000) };
}

export function csvTable(name: string, text: string): Table {
  const parsed = Papa.parse<Record<string, any>>(text.trim(), { header: true, skipEmptyLines: true, dynamicTyping: false });
  const rows = parsed.data.filter((r) => Object.values(r).some((v) => String(v ?? "").trim() !== ""));
  return { name, columns: parsed.meta.fields ?? [], rows, total: rows.length };
}

async function tallyTable(name: string, xml: string): Promise<Table> {
  const { XMLParser } = await import("fast-xml-parser");
  const doc = new XMLParser({ ignoreAttributes: false }).parse(xml);
  const vouchers: any[] = [];
  const walk = (o: any) => {
    if (!o || typeof o !== "object") return;
    for (const [k, v] of Object.entries(o)) {
      if (k === "VOUCHER") (Array.isArray(v) ? v : [v]).forEach((x) => vouchers.push(x));
      else walk(v);
    }
  };
  walk(doc);
  const rows = vouchers.map((v) => ({
    voucher_type: v.VOUCHERTYPENAME ?? v["@_VCHTYPE"],
    invoice_no: v.REFERENCE ?? v.VOUCHERNUMBER,
    date: String(v.DATE ?? "").replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3"),
    vendor: v.PARTYLEDGERNAME,
    gstin: v.PARTYGSTIN ?? "",
    po_no: v.ORDERNO ?? "",
    taxable: Math.abs(Number(v.TAXABLE ?? 0)) || "",
    gst: Math.abs(Number(v.GSTAMOUNT ?? 0)) || "",
    total: Math.abs(Number(v.AMOUNT ?? v["ALLLEDGERENTRIES.LIST"]?.[0]?.AMOUNT ?? 0)),
    narration: v.NARRATION ?? "",
    msme: v.MSME ?? "",
  }));
  return { name: `${name} › Tally vouchers`, columns: rows[0] ? Object.keys(rows[0]) : [], rows, total: rows.length };
}

export async function readSheet(url: string): Promise<Table[]> {
  const m = url.match(/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!m) throw new Error("Not a Google Sheets link");
  const gid = url.match(/[#&?]gid=(\d+)/)?.[1] ?? "0";
  const r = await fetch(`https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv&gid=${gid}`, { redirect: "follow", signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error(`Sheet not readable (HTTP ${r.status}). Share it as "anyone with the link can view".`);
  const text = await r.text();
  if (text.trim().startsWith("<")) throw new Error('Sheet is private. Share it as "anyone with the link can view".');
  return [csvTable("Google Sheet", text)];
}

/** Read-only: we only run SELECTs we generate, with quoted identifiers, limited rows. */
export async function readDatabase(conn: string): Promise<Table[]> {
  const LIMIT = 5000;
  if (/^postgres(ql)?:\/\//.test(conn)) {
    const { Client } = await import("pg");
    const c = new Client({ connectionString: conn, statement_timeout: 10000, connectionTimeoutMillis: 8000 });
    await c.connect();
    try {
      await c.query("SET default_transaction_read_only = on");
      const t = await c.query("SELECT table_schema, table_name FROM information_schema.tables WHERE table_type='BASE TABLE' AND table_schema NOT IN ('pg_catalog','information_schema') LIMIT 25");
      const out: Table[] = [];
      for (const r of t.rows) {
        const q = `"${r.table_schema.replace(/"/g, '""')}"."${r.table_name.replace(/"/g, '""')}"`;
        const rows = (await c.query(`SELECT * FROM ${q} LIMIT ${LIMIT}`)).rows;
        out.push({ name: `${r.table_schema}.${r.table_name}`, columns: rows[0] ? Object.keys(rows[0]) : [], rows, total: rows.length });
      }
      return out;
    } finally {
      await c.end();
    }
  }
  if (/^mysql:\/\//.test(conn)) {
    const mysql = await import("mysql2/promise");
    const c = await mysql.createConnection({ uri: conn, connectTimeout: 8000 });
    try {
      await c.query("SET SESSION TRANSACTION READ ONLY");
      const [tables] = (await c.query("SHOW TABLES")) as any;
      const out: Table[] = [];
      for (const r of (tables as any[]).slice(0, 25)) {
        const name = String(Object.values(r)[0]);
        const [rows] = (await c.query(`SELECT * FROM \`${name.replace(/`/g, "``")}\` LIMIT ${LIMIT}`)) as any;
        out.push({ name, columns: rows[0] ? Object.keys(rows[0]) : [], rows, total: rows.length });
      }
      return out;
    } finally {
      await c.end();
    }
  }
  const path = conn.replace(/^sqlite:(\/\/)?/, "");
  const { DatabaseSync } = await import("node:sqlite");
  const fs = await import("node:fs");
  const nodePath = await import("node:path");
  const resolved = path.startsWith("samples/") ? nodePath.join(process.cwd(), "public", path) : path;
  if (!fs.existsSync(resolved)) throw new Error(`SQLite file not found: ${path}`);
  const d = new DatabaseSync(resolved, { readOnly: true });
  try {
    const tables = d.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' LIMIT 25").all() as { name: string }[];
    return tables.map((t) => {
      const rows = d.prepare(`SELECT * FROM "${t.name.replace(/"/g, '""')}" LIMIT ${LIMIT}`).all() as Record<string, any>[];
      return { name: t.name, columns: rows[0] ? Object.keys(rows[0]) : [], rows, total: rows.length };
    });
  } finally {
    d.close();
  }
}

/* ------------------------------------------------------------------ mapping */

const SYN: Record<string, string[]> = {
  invoice_no: ["invoice", "invoiceno", "invoicenumber", "invno", "billno", "billnumber", "vouchernumber", "voucherno", "reference", "docno"],
  vendor: ["vendor", "supplier", "party", "partyname", "creditor", "payee", "vendorname", "suppliername"],
  customer: ["customer", "client", "account", "buyer", "customername"],
  gstin: ["gstin", "gstno", "gstnumber", "suppliergstin"],
  po_no: ["po", "pono", "ponumber", "purchaseorder", "orderno", "ordernumber"],
  grn_no: ["grn", "grnno", "receiptno", "goodsreceipt", "mrn"],
  date: ["date", "invoicedate", "billdate", "docdate", "postingdate"],
  item: ["item", "description", "material", "product", "sku", "narration"],
  qty: ["qty", "quantity", "units", "invoicedqty", "orderqty", "orderquantity"],
  qty_received: ["qtyreceived", "receivedqty", "received", "quantityreceived", "grnqty"],
  unit_price: ["rate", "price", "unitprice", "unitrate"],
  taxable: ["taxable", "taxablevalue", "basic", "subtotal", "netamount", "assessablevalue"],
  gst: ["gst", "tax", "igst", "gstamount", "taxamount", "totaltax"],
  total: ["total", "amount", "grandtotal", "invoiceamount", "invoicetotal", "gross"],
  amount: ["amount", "total", "value", "billamount", "invoiceamount"],
  msme: ["msme", "udyam", "smallenterprise"],
  provider: ["provider", "cloud", "vendor"],
  instance_id: ["instance", "instanceid", "node", "nodeid", "host", "vm", "server"],
  hours: ["hours", "hrs", "usagehours", "billedhours", "nodehours", "gpuhours", "duration"],
  rate: ["rate", "hourlyrate", "rateperhour", "price"],
  gpu_type: ["gpu", "gputype", "sku", "instancetype"],
  line_id: ["lineid", "line", "lineitem", "linenumber"],
  provisioned_at: ["provisioned", "provisionedat", "start", "starttime", "launched", "createdat"],
  terminated_at: ["terminated", "terminatedat", "end", "endtime", "deletedat", "stopped"],
  job_id: ["job", "jobid"],
  team: ["team", "project", "account"],
  tokens_m: ["tokens", "tokensm", "tokensmillion", "usage", "mtokens"],
  rate_per_m: ["ratepermillion", "ratem", "pricepermillion", "rate"],
  period: ["period", "month", "billingperiod"],
  claim_no: ["claim", "claimno", "claimnumber", "claimid"],
  distributor: ["distributor", "dealer", "stockist", "partner"],
  scheme: ["scheme", "schemecode", "promotion", "program"],
  cases_claimed: ["casesclaimed", "claimedcases", "claimedqty", "cases"],
  cases_sold: ["casessold", "soldcases", "secondarysales", "salesqty", "cases"],
  rate_per_case: ["ratepercase", "percase", "schemerate"],
  bill_no: ["billno", "bill", "billnumber"],
  society: ["society", "dcs", "mandali", "village"],
  litres: ["litres", "liters", "ltrs", "volume", "qtylitres"],
  litres_received: ["litresreceived", "receivedlitres", "litres", "liters"],
  fat: ["fat", "fatpct", "fatpercent"],
  snf: ["snf", "snfpct"],
  avg_fat: ["avgfat", "fat", "fatpct"],
  avg_snf: ["avgsnf", "snf"],
  transporter: ["transporter", "carrier", "logistics", "vendor"],
  trips: ["trips", "nooftrips", "tripcount"],
  km: ["km", "kms", "distance", "kilometres", "kilometers"],
  rate_per_km: ["rateperkm", "perkm", "kmrate"],
  surcharge: ["surcharge", "reefersurcharge", "extra", "addon"],
  trip_id: ["trip", "tripid", "tripno"],
  contract_id: ["contract", "contractid", "msa", "agreement"],
  ref: ["ref", "id", "reference"],
  outcome: ["outcome", "decision", "result"],
  variance: ["variance", "difference", "diff"],
  kind: ["kind", "type", "casetype"],
  note: ["note", "comment", "reason"],
  value: ["value", "pct", "percent"],
  type: ["type", "correctiontype"],
};

const normKey = (s: string) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");

export function heuristicMap(columns: string[], sample: Record<string, any>[]): Mapping {
  if (sample[0]?.__kind && CANONICAL[sample[0].__kind]) {
    const kind = sample[0].__kind;
    const fm: Record<string, string> = {};
    for (const f of CANONICAL[kind].fields) if (columns.includes(f)) fm[f] = f;
    return { kind, fieldMap: fm, confidence: 1, by: "native" };
  }
  const cols = columns.map((c) => ({ c, n: normKey(c) }));
  let best: Mapping = { kind: null, fieldMap: {}, confidence: 0, by: "heuristic" };
  for (const [kind, spec] of Object.entries(CANONICAL)) {
    const fm: Record<string, string> = {};
    const used = new Set<string>();
    for (const f of spec.fields) {
      const exact = cols.find((x) => x.n === normKey(f) && !used.has(x.c));
      const syn = exact ?? cols.find((x) => !used.has(x.c) && (SYN[f] ?? []).some((s) => x.n === s || (s.length > 3 && x.n.includes(s))));
      if (syn) {
        fm[f] = syn.c;
        used.add(syn.c);
      }
    }
    const keyHit = fm[spec.key] ? 1 : 0;
    const score = (Object.keys(fm).length / spec.fields.length) * 0.7 + keyHit * 0.3;
    if (Object.keys(fm).length >= 2 && score > best.confidence) best = { kind, fieldMap: fm, confidence: Math.round(score * 100) / 100, by: "heuristic" };
  }
  return best;
}

async function llmMap(columns: string[], sample: Record<string, any>[]): Promise<Mapping | null> {
  const spec = Object.entries(CANONICAL).map(([k, v]) => `${k} (${v.label}): ${v.fields.join(", ")}`).join("\n");
  const out = await json(
    z.object({ kind: z.string().nullish().transform((k) => k ?? null), fieldMap: z.record(z.string(), z.string().nullish()).nullish().transform((m) => Object.fromEntries(Object.entries(m ?? {}).filter(([, v]) => !!v)) as Record<string, string>), confidence: z.coerce.number().catch(0.6) }),
    `You are a data steward mapping a company's table onto canonical finance record kinds.\nKinds:\n${spec}\nReturn {kind, fieldMap: {canonical_field: source_column}, confidence 0-1}. Use kind null if nothing fits. Only use source columns that exist.`,
    JSON.stringify({ columns, sample: sample.slice(0, 3) }),
    500,
  );
  if (!out || (out.kind && !CANONICAL[out.kind])) return null;
  const fm: Record<string, string> = {};
  for (const [f, c] of Object.entries(out.fieldMap)) if (columns.includes(c) && out.kind && CANONICAL[out.kind].fields.includes(f)) fm[f] = c;
  return { kind: out.kind, fieldMap: fm, confidence: out.confidence, by: "llm" };
}

export async function mapTable(t: Table): Promise<Mapping> {
  const h = heuristicMap(t.columns, t.rows);
  if (h.by === "native" || h.confidence >= 0.6) return h;
  return (await llmMap(t.columns, t.rows)) ?? h;
}

/* ------------------------------------------------------------------ import */

const NUMERIC = new Set(["hours", "rate", "amount", "gpus", "tokens_m", "rate_per_m", "qty", "unit_price", "taxable", "gst", "total", "qty_received", "cases_claimed", "rate_per_case", "cases_sold", "litres", "fat", "snf", "litres_received", "avg_fat", "avg_snf", "trips", "km", "rate_per_km", "surcharge", "variance", "value"]);
const toNum = (v: any) => {
  if (typeof v === "number") return v;
  const n = Number(String(v ?? "").replace(/[₹,\s]|INR|Rs\.?/gi, ""));
  return Number.isFinite(n) ? n : 0;
};

function toCanonical(kind: string, fm: Record<string, string>, row: Record<string, any>) {
  const out: Record<string, any> = {};
  for (const f of CANONICAL[kind].fields) {
    const col = fm[f];
    if (!col) continue;
    let v = row[col];
    if (typeof v === "string" && (v.trim().startsWith("{") || v.trim().startsWith("["))) {
      try { v = JSON.parse(v); } catch {}
    }
    out[f] = NUMERIC.has(f) ? toNum(v) : v;
  }
  if (kind === "purchase_invoice") {
    if (!out.total && out.taxable) out.total = Number(out.taxable) + Number(out.gst ?? 0);
    if (!out.taxable && out.total) out.taxable = Number(out.total) - Number(out.gst ?? 0);
    if (out.msme !== undefined) out.msme = /^(y|yes|true|1)$/i.test(String(out.msme));
  }
  if (kind === "instance_lifecycle" && !out.hours && out.provisioned_at && out.terminated_at) {
    const h = (Date.parse(out.terminated_at) - Date.parse(out.provisioned_at)) / 3.6e6;
    if (Number.isFinite(h)) out.hours = Math.round(h);
  }
  if (kind === "gpu_invoice_line" && !out.amount && out.hours && out.rate) out.amount = out.hours * out.rate;
  if (kind === "scheme_claim" && !out.amount) out.amount = Number(out.cases_claimed ?? 0) * Number(out.rate_per_case ?? 0);
  if (kind === "contract" && typeof out.terms === "string") out.terms = j(out.terms, {});
  if (kind === "contract" && typeof out.clauses === "string") out.clauses = j(out.clauses, []);
  return out;
}

export async function importTable(companyId: string, sourceId: string, t: Table, m: Mapping) {
  const issues: string[] = [];
  if (!m.kind) return { imported: 0, issues: ["No matching record type — kept as reference only"] };
  const key = CANONICAL[m.kind].key;
  const seen = new Set<string>();
  let imported = 0;
  let missingKey = 0;
  let dupes = 0;
  let conflicts = 0;
  for (const [i, row] of t.rows.entries()) {
    const data = toCanonical(m.kind, m.fieldMap, row);
    let ext = data[key] != null && String(data[key]).trim() !== "" ? String(data[key]) : "";
    if (!ext) {
      missingKey++;
      ext = `${sourceId}-${i + 1}`;
      data[key] = ext;
    }
    if (seen.has(ext)) {
      dupes++;
      continue;
    }
    seen.add(ext);
    const prev = await get<{ data: string; source_id: string }>("SELECT data, source_id FROM records WHERE company_id = ? AND kind = ? AND ext_id = ?", companyId, m.kind, ext);
    if (prev && prev.source_id !== sourceId) {
      const pd = j<any>(prev.data, {});
      const amtField = ["total", "amount", "hours", "tokens_m"].find((f) => pd[f] != null && data[f] != null);
      if (amtField && Number(pd[amtField]) !== Number(data[amtField])) conflicts++;
    }
    await upsertRecord(companyId, sourceId, m.kind, ext, data);
    imported++;
  }
  if (missingKey) issues.push(`${missingKey} row(s) had no ${key}; gave them stable ids`);
  if (dupes) issues.push(`${dupes} duplicate ${key}(s) in this source — kept the first`);
  if (conflicts) issues.push(`${conflicts} record(s) disagree with another source on amounts — agents will decide which to trust`);
  const unmapped = t.columns.filter((c) => !Object.values(m.fieldMap).includes(c) && c !== "__kind");
  if (unmapped.length) issues.push(`Not used: ${unmapped.slice(0, 6).join(", ")}${unmapped.length > 6 ? "…" : ""}`);
  return { imported, issues };
}

/** Profile + import every table of a source; records a step in the audit log. */
export async function ingest(companyId: string, source: { type: string; name: string; detail?: string }, tables: Table[], text?: string) {
  const id = `${companyId}:src-${Math.random().toString(36).slice(2, 7)}`;
  await run("INSERT INTO sources (id, company_id, type, name, meta, status, created_at) VALUES (?,?,?,?,?,?,?)", id, companyId, source.type, source.name, JSON.stringify({ detail: source.detail ?? "" }), "profiling", now());
  await emit(companyId, { type: "onboarding", phase: "source", data: { id, name: source.name } });
  const profiles: Profile[] = [];
  for (const t of tables) {
    const mapping = await mapTable(t);
    const { imported, issues } = await importTable(companyId, id, t, mapping);
    profiles.push({ table: t.name, rows: t.total, columns: t.columns.filter((c) => c !== "__kind"), sample: t.rows.slice(0, 3).map((r) => { const { __kind, ...rest } = r; void __kind; return rest; }), mapping, issues, imported });
  }
  await graphFromData(companyId, id, source.name, profiles);
  const total = profiles.reduce((a, p) => a + p.imported, 0);
  await run("UPDATE sources SET status = ?, record_count = ?, meta = ? WHERE id = ?", "synced", total, JSON.stringify({ detail: source.detail ?? "", profiles: profiles.map((p) => ({ ...p, sample: p.sample.slice(0, 2) })), text: text?.slice(0, 4000) }), id);
  await audit(companyId, `${companyId}:steward`, "map_source", id, { name: source.name, tables: profiles.map((p) => ({ table: p.table, kind: p.mapping.kind, imported: p.imported })) });
  await emit(companyId, { type: "changed" });
  return { id, name: source.name, type: source.type, profiles, text: text?.slice(0, 600) };
}

/* ------------------------------------------------------------------ data → knowledge graph */

const PROCESS: Record<string, { id: string; label: string; party?: string; partyType?: string; verb?: string }> = {
  gpu_invoice_line: { id: "p-compute", label: "GPU / compute payables", party: "provider", partyType: "vendor", verb: "pays" },
  provider_meter: { id: "p-compute", label: "GPU / compute payables" },
  instance_lifecycle: { id: "p-compute", label: "GPU / compute payables" },
  job_log: { id: "p-compute", label: "GPU / compute payables" },
  customer_invoice: { id: "p-revenue", label: "Customer billing", party: "customer", partyType: "customer", verb: "bills" },
  api_meter: { id: "p-revenue", label: "Customer billing" },
  purchase_invoice: { id: "p-ap", label: "Supplier payables", party: "vendor", partyType: "vendor", verb: "pays" },
  po: { id: "p-ap", label: "Supplier payables" },
  grn: { id: "p-ap", label: "Supplier payables" },
  gstr2b: { id: "p-gst", label: "GST input credit" },
  scheme_claim: { id: "p-scheme", label: "Trade scheme claims", party: "distributor", partyType: "customer", verb: "credits" },
  secondary_sales: { id: "p-scheme", label: "Trade scheme claims" },
  milk_bill: { id: "p-milk", label: "Milk procurement payments", party: "society", partyType: "vendor", verb: "pays" },
  milk_quality: { id: "p-milk", label: "Milk procurement payments" },
  freight_invoice: { id: "p-freight", label: "Freight payables", party: "transporter", partyType: "vendor", verb: "pays" },
  trip_log: { id: "p-freight", label: "Freight payables" },
  contract: { id: "p-contracts", label: "Contracts", party: "counterparty", partyType: "vendor", verb: "signed with" },
  ledger_history: { id: "p-history", label: "Past payables decisions" },
  precedent: { id: "p-history", label: "Past payables decisions" },
};

const gslug = (s: string) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

async function graphFromData(companyId: string, sourceId: string, sourceName: string, profiles: Profile[]) {
  const t = now();
  const node = (id: string, type: string, label: string, detail?: string) =>
    run("INSERT OR IGNORE INTO kg_nodes (id, company_id, type, label, detail, status, origin, created_at) VALUES (?,?,?,?,?,?,?,?)", id, companyId, type, label, detail ?? null, "confirmed", "data", t);
  const edge = (a: string, b: string, l: string) => run("INSERT OR IGNORE INTO kg_edges (company_id, src, dst, label) VALUES (?,?,?,?)", companyId, a, b, l);
  const sys = `src-${gslug(sourceName)}`;
  if (profiles.some((p) => p.mapping.kind)) {
    await node(sys, "system", sourceName.replace(/\.(csv|json|xml|xlsx|sqlite)$/i, ""), `Connected source · ${profiles.reduce((a, p) => a + p.imported, 0)} records`);
  }
  for (const p of profiles) {
    const proc = p.mapping.kind ? PROCESS[p.mapping.kind] : undefined;
    if (!proc) continue;
    await node(proc.id, "process", proc.label);
    await edge("co", proc.id, "runs");
    await edge(proc.id, sys, "evidence");
    if (proc.party) {
      const rows = (await get<{ n: number }>("SELECT COUNT(*) n FROM records WHERE company_id = ? AND source_id = ?", companyId, sourceId))?.n ?? 0;
      void rows;
      const parties = new Map<string, number>();
      for (const r of await all_(companyId, sourceId, p.mapping.kind!)) {
        const v = r[proc.party];
        if (v) parties.set(String(v), (parties.get(String(v)) ?? 0) + 1);
      }
      for (const [name, n] of [...parties.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)) {
        const pid = `${proc.partyType === "customer" ? "c" : "v"}-${gslug(name)}`;
        await node(pid, proc.partyType!, name, `${n} record(s) in ${sourceName}`);
        await edge(proc.id, pid, proc.verb ?? "with");
      }
    }
  }
}

async function all_(companyId: string, sourceId: string, kind: string) {
  return (await allRows<{ data: string }>("SELECT data FROM records WHERE company_id = ? AND source_id = ? AND kind = ? LIMIT 500", companyId, sourceId, kind)).map((r) => j<Record<string, unknown>>(r.data, {}));
}
