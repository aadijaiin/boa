/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Writes the demo companies' records as the messy files a finance team would
 * actually hand over: CSVs with their own column names, a Tally XML export, a
 * SQLite "ERP" and contracts as JSON. Onboarding ingests these through the same
 * connectors a judge's own files would go through.
 */
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import Papa from "papaparse";
import { AMUL, SARVAM, type CompanySeed } from "../src/server/sim/companies";

const HEADERS: Record<string, Record<string, string>> = {
  gpu_invoice_line: { line_id: "Line ID", invoice_no: "Invoice No", provider: "Provider", instance_id: "Node", gpu_type: "GPU", gpus: "GPUs", hours: "Billed Hours", rate: "Rate", amount: "Amount", period: "Period", contract_id: "Contract" },
  instance_lifecycle: { instance_id: "instance_id", provider: "provider", provisioned_at: "provisioned_at", terminated_at: "terminated_at", hours: "hours" },
  provider_meter: { instance_id: "Instance", provider: "Provider", hours: "Usage Hours" },
  job_log: { job_id: "JobID", instance_id: "NodeList", team: "Account", hours: "Elapsed Hours" },
  api_meter: { meter_id: "meter_id", customer: "customer", period: "period", tokens_m: "tokens_m" },
  customer_invoice: { invoice_no: "Invoice Number", customer: "Customer", period: "Billing Period", tokens_m: "Tokens (M)", rate_per_m: "Rate per M", amount: "Invoice Amount", contract_id: "Contract" },
  gstr2b: { ref: "Ref", invoice_no: "Invoice number", gstin: "GSTIN of supplier", taxable: "Taxable Value", gst: "Total Tax" },
  scheme_claim: { claim_no: "Claim No", distributor: "Distributor", scheme: "Scheme", period: "Period", cases_claimed: "Cases Claimed", rate_per_case: "Rate per Case", amount: "Claim Amount" },
  secondary_sales: { ref: "Ref", distributor: "Distributor", scheme: "Scheme", period: "Period", cases_sold: "Cases Sold" },
  milk_bill: { bill_no: "Bill No", society: "Society", period: "Period", litres: "Litres", fat: "Fat %", snf: "SNF %", amount: "Bill Amount", contract_id: "Contract" },
  milk_quality: { ref: "Ref", society: "Society", period: "Period", litres_received: "Litres Received", avg_fat: "Avg Fat", avg_snf: "Avg SNF" },
  freight_invoice: { invoice_no: "Invoice No", transporter: "Transporter", period: "Period", trips: "Trips", km: "KM", rate_per_km: "Rate per KM", surcharge: "Reefer Surcharge", amount: "Invoice Amount", contract_id: "Contract" },
  trip_log: { trip_id: "Trip ID", transporter: "Transporter", period: "Period", km: "Distance KM" },
  ledger_history: { ref: "ref", vendor: "vendor", kind: "kind", variance: "variance", outcome: "outcome", period: "period" },
  precedent: { ref: "ref", kind: "kind", title: "title", note: "note", type: "type", value: "value", period: "period" },
};

const FILE: Record<string, string> = {
  gpu_invoice_line: "gpu-invoice-lines.csv",
  instance_lifecycle: "cluster-instance-lifecycle.csv",
  provider_meter: "provider-usage-meter.csv",
  job_log: "slurm-sacct-export.csv",
  api_meter: "api-gateway-usage.csv",
  customer_invoice: "customer-invoices.csv",
  gstr2b: "gstr-2b.csv",
  scheme_claim: "distributor-scheme-claims.csv",
  secondary_sales: "dms-secondary-sales.csv",
  milk_bill: "society-milk-bills.csv",
  milk_quality: "chilling-centre-lab-tests.csv",
  freight_invoice: "freight-invoices.csv",
  trip_log: "telematics-trips.csv",
  ledger_history: "past-payables-6-months.csv",
  precedent: "past-judgement-calls.csv",
};

function write(seed: CompanySeed) {
  const dir = path.join(process.cwd(), "public", "samples", seed.id);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const all = [...seed.base, ...seed.feed.flat()].filter((r) => !r.data.__history || r.kind === "purchase_invoice");
  const byKind = new Map<string, any[]>();
  all.forEach((r) => byKind.set(r.kind, [...(byKind.get(r.kind) ?? []), r.data]));
  seed.history.forEach((h, i) => byKind.set("ledger_history", [...(byKind.get("ledger_history") ?? []), { ref: `H-${i + 1}`, ...h }]));
  seed.precedents.forEach((p) => byKind.set("precedent", [...(byKind.get("precedent") ?? []), { ref: p.id, kind: p.kind, title: p.title, note: p.note, type: p.data.type, value: p.data.value, period: p.period }]));
  const files: string[] = [];

  for (const [kind, rows] of byKind) {
    if (kind === "contract") {
      fs.writeFileSync(path.join(dir, "contracts.json"), JSON.stringify({ kind: "contract", records: rows }, null, 2));
      files.push("contracts.json");
      continue;
    }
    if (kind === "purchase_invoice" || kind === "po" || kind === "grn") continue; // go to ERP / Tally below
    const h = HEADERS[kind];
    if (!h) continue;
    const csv = Papa.unparse(rows.map((r) => Object.fromEntries(Object.entries(h).map(([k, label]) => [label, r[k] ?? ""]))));
    fs.writeFileSync(path.join(dir, FILE[kind]), csv);
    files.push(FILE[kind]);
  }

  const pis = byKind.get("purchase_invoice") ?? [];
  const pos = byKind.get("po") ?? [];
  const grns = byKind.get("grn") ?? [];
  if (pos.length || grns.length) {
    // SAP-like replica: an SQLite file with its own table and column names
    const dbPath = path.join(dir, "erp-replica.sqlite");
    const d = new DatabaseSync(dbPath);
    d.exec(`CREATE TABLE purchase_orders (PO_Number TEXT, Vendor_Name TEXT, Material TEXT, Order_Qty REAL, Unit_Price REAL);
            CREATE TABLE goods_receipts (GRN_No TEXT, PO_Number TEXT, Qty_Received REAL, Posting_Date TEXT);
            CREATE TABLE supplier_invoices (Invoice_No TEXT, Supplier TEXT, Supplier_GSTIN TEXT, PO_Number TEXT, Invoice_Date TEXT, Description TEXT, Qty REAL, Rate REAL, Taxable_Value REAL, GST_Amount REAL, Invoice_Total REAL, MSME TEXT);`);
    pos.forEach((p) => d.prepare("INSERT INTO purchase_orders VALUES (?,?,?,?,?)").run(p.po_no, p.vendor, p.item, p.qty, p.unit_price));
    grns.forEach((g) => d.prepare("INSERT INTO goods_receipts VALUES (?,?,?,?)").run(g.grn_no, g.po_no, g.qty_received, g.date));
    pis.forEach((p) => d.prepare("INSERT INTO supplier_invoices VALUES (?,?,?,?,?,?,?,?,?,?,?,?)").run(p.invoice_no, p.vendor, p.gstin, p.po_no ?? "", p.date, p.item, p.qty, p.unit_price, p.taxable, p.gst, p.total, p.msme ? "Yes" : "No"));
    d.close();
    files.push("erp-replica.sqlite");
  } else if (pis.length) {
    // Tally Prime XML export of purchase vouchers
    const v = pis
      .map(
        (p) => `   <TALLYMESSAGE><VOUCHER VCHTYPE="Purchase"><DATE>${String(p.date).replace(/-/g, "")}</DATE><VOUCHERTYPENAME>Purchase</VOUCHERTYPENAME><VOUCHERNUMBER>${p.invoice_no}</VOUCHERNUMBER><REFERENCE>${p.invoice_no}</REFERENCE><PARTYLEDGERNAME>${p.vendor}</PARTYLEDGERNAME><PARTYGSTIN>${p.gstin}</PARTYGSTIN><TAXABLE>${p.taxable}</TAXABLE><GSTAMOUNT>${p.gst}</GSTAMOUNT><AMOUNT>-${p.total}</AMOUNT><NARRATION>${p.item}</NARRATION><MSME>${p.msme ? "Yes" : "No"}</MSME></VOUCHER></TALLYMESSAGE>`,
      )
      .join("\n");
    fs.writeFileSync(path.join(dir, "tally-purchase-vouchers.xml"), `<ENVELOPE>\n <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>\n <BODY><IMPORTDATA><REQUESTDATA>\n${v}\n </REQUESTDATA></IMPORTDATA></BODY>\n</ENVELOPE>\n`);
    files.push("tally-purchase-vouchers.xml");
  }
  const notes = `# ${seed.name} — finance notes\n\n${seed.profile.summary}\n\n${seed.interview.map((x) => `- ${x.q}\n  ${x.a}`).join("\n")}\n`;
  fs.writeFileSync(path.join(dir, "finance-notes.md"), notes);
  files.push("finance-notes.md");
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify({ company: seed.name, disclaimer: seed.disclaimer, files }, null, 2));
  console.log(seed.id, files.length, "files");
}

write(SARVAM);
write(AMUL);
