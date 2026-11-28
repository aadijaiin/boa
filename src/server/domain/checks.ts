/* eslint-disable @typescript-eslint/no-explicit-any */
import { inr, num } from "@/lib/format";
import { find, record, records, sourceName, type Rec } from "./records";

export type Row = { label: string; sub?: string; value: string; delta?: string; tone?: "bad" | "warn" | "ok" | "muted"; source?: string };
export type Citation = { id: string; title: string; text: string; doc?: string };
export type SourceRef = { kind: string; ext: string; label: string; from: string; summary: string; missing?: boolean };
export type Proposal = { action: string; label: string; amount: number; counterparty: string; text: string };

export type Finding = {
  clean: boolean;
  verdict: string;
  headline: string;
  rows: Row[];
  total?: { label: string; value: string; tone: "bad" | "ok" | "warn" };
  impact: number;
  trusted: string;
  citations: Citation[];
  proposal?: Proposal;
  metrics: Record<string, number>;
  notes?: string[];
};

const ref = (r: Rec | undefined, kind: string, ext: string, label: string, summary: string): SourceRef =>
  r ? { kind, ext: r.ext_id, label, from: sourceName(r.source_id), summary } : { kind, ext, label, from: "—", summary: "not found", missing: true };

const clause = (contract: Rec | undefined, id: string): Citation | null => {
  const c = (contract?.data?.clauses ?? []).find((x: any) => x.id === id);
  return c ? { id: `§${c.id}`, title: c.title, text: c.text, doc: contract!.ext_id } : null;
};

const delta = (a: number, b: number, unit: string) => {
  const d = a - b;
  if (Math.abs(d) < 1e-9) return undefined;
  return `${d > 0 ? "+" : "−"}${num(Math.abs(d), 2)}${unit}`;
};

/* ------------------------------------------------------------------ gather */

export function gather(companyId: string, kind: string, subject: any): SourceRef[] {
  const s = subject.ref as string;
  switch (kind) {
    case "gpu_invoice": {
      const line = record(companyId, "gpu_invoice_line", s);
      const iid = line?.data.instance_id;
      const life = iid ? record(companyId, "instance_lifecycle", iid) : undefined;
      const meter = iid ? record(companyId, "provider_meter", iid) : undefined;
      const jobs = iid ? find(companyId, "job_log", (d) => d.instance_id === iid) : [];
      const contract = line ? record(companyId, "contract", line.data.contract_id) : undefined;
      return [
        ref(line, "gpu_invoice_line", s, "Invoice line", line ? `${num(line.data.hours)} h × ${inr(line.data.rate)}/h = ${inr(line.data.amount)}` : ""),
        ref(meter, "provider_meter", iid, "Provider meter", meter ? `${num(meter.data.hours)} h metered` : ""),
        ref(life, "instance_lifecycle", iid, "Instance lifecycle", life ? `${life.data.provisioned_at} → ${life.data.terminated_at}` : ""),
        jobs.length
          ? { kind: "job_log", ext: jobs.map((x) => x.ext_id).join(", "), label: "Training job logs", from: sourceName(jobs[0].source_id), summary: `${jobs.length} job(s), ${num(jobs.reduce((a, x) => a + Number(x.data.hours), 0))} h` }
          : { kind: "job_log", ext: iid, label: "Training job logs", from: "—", summary: "no jobs found", missing: true },
        ref(contract, "contract", line?.data.contract_id, "Contract", contract?.data.title ?? ""),
      ];
    }
    case "api_billing": {
      const inv = record(companyId, "customer_invoice", s);
      const meter = inv ? find(companyId, "api_meter", (d) => d.customer === inv.data.customer && d.period === inv.data.period)[0] : undefined;
      const contract = inv ? record(companyId, "contract", inv.data.contract_id) : undefined;
      return [
        ref(inv, "customer_invoice", s, "Customer invoice", inv ? `${num(inv.data.tokens_m)}M tokens → ${inr(inv.data.amount)}` : ""),
        ref(meter, "api_meter", `${inv?.data.customer}/${inv?.data.period}`, "API gateway meter", meter ? `${num(meter.data.tokens_m)}M tokens metered` : ""),
        ref(contract, "contract", inv?.data.contract_id, "Customer contract", contract?.data.title ?? ""),
      ];
    }
    case "itc_risk":
    case "three_way":
    case "duplicate_invoice": {
      const inv = record(companyId, "purchase_invoice", s);
      const out: SourceRef[] = [ref(inv, "purchase_invoice", s, "Purchase invoice", inv ? `${inv.data.vendor} · ${inr(inv.data.total)}` : "")];
      if (kind === "itc_risk") {
        const b = inv ? find(companyId, "gstr2b", (d) => norm(d.invoice_no) === norm(inv.data.invoice_no) && d.gstin === inv.data.gstin)[0] : undefined;
        out.push(ref(b, "gstr2b", inv?.data.invoice_no, "GSTR-2B (GST portal)", b ? `GST ${inr(b.data.gst)} reported by supplier` : "supplier has not reported this invoice"));
      }
      if (kind === "three_way") {
        const po = inv ? record(companyId, "po", inv.data.po_no) : undefined;
        const grns = inv ? find(companyId, "grn", (d) => d.po_no === inv.data.po_no) : [];
        out.push(ref(po, "po", inv?.data.po_no, "Purchase order", po ? `${num(po.data.qty)} × ${inr(po.data.unit_price, { decimals: true })}` : ""));
        out.push(
          grns.length
            ? { kind: "grn", ext: grns.map((g) => g.ext_id).join(", "), label: "Goods receipts", from: sourceName(grns[0].source_id), summary: `${num(grns.reduce((a, g) => a + Number(g.data.qty_received), 0))} received` }
            : { kind: "grn", ext: inv?.data.po_no, label: "Goods receipts", from: "—", summary: "nothing received", missing: true },
        );
      }
      if (kind === "duplicate_invoice" && inv) {
        const twin = duplicateOf(companyId, inv);
        out.push(ref(twin, "purchase_invoice", "", "Earlier invoice", twin ? `${twin.data.invoice_no} · ${inr(twin.data.total)} · ${twin.data.date}` : ""));
      }
      return out;
    }
    case "scheme_claim": {
      const c = record(companyId, "scheme_claim", s);
      const sales = c ? find(companyId, "secondary_sales", (d) => d.distributor === c.data.distributor && d.scheme === c.data.scheme && d.period === c.data.period)[0] : undefined;
      return [
        ref(c, "scheme_claim", s, "Scheme claim", c ? `${num(c.data.cases_claimed)} cases × ${inr(c.data.rate_per_case)}` : ""),
        ref(sales, "secondary_sales", `${c?.data.distributor}/${c?.data.period}`, "Secondary sales (DMS)", sales ? `${num(sales.data.cases_sold)} cases sold to retailers` : ""),
      ];
    }
    case "milk_bill": {
      const b = record(companyId, "milk_bill", s);
      const q = b ? find(companyId, "milk_quality", (d) => d.society === b.data.society && d.period === b.data.period)[0] : undefined;
      const contract = b ? record(companyId, "contract", b.data.contract_id) : undefined;
      return [
        ref(b, "milk_bill", s, "Society bill", b ? `${num(b.data.litres)} L @ ${b.data.fat}% fat / ${b.data.snf}% SNF → ${inr(b.data.amount)}` : ""),
        ref(q, "milk_quality", `${b?.data.society}/${b?.data.period}`, "Chilling-centre lab tests", q ? `${num(q.data.litres_received)} L @ ${q.data.avg_fat}% / ${q.data.avg_snf}%` : ""),
        ref(contract, "contract", b?.data.contract_id, "Procurement price chart", contract?.data.title ?? ""),
      ];
    }
    case "freight": {
      const f = record(companyId, "freight_invoice", s);
      const trips = f ? find(companyId, "trip_log", (d) => d.transporter === f.data.transporter && d.period === f.data.period) : [];
      const contract = f ? record(companyId, "contract", f.data.contract_id) : undefined;
      return [
        ref(f, "freight_invoice", s, "Freight invoice", f ? `${f.data.trips} trips, ${num(f.data.km)} km → ${inr(f.data.amount)}` : ""),
        trips.length
          ? { kind: "trip_log", ext: `${trips.length} trips`, label: "GPS trip log", from: sourceName(trips[0].source_id), summary: `${trips.length} trips, ${num(trips.reduce((a, t) => a + Number(t.data.km), 0))} km` }
          : { kind: "trip_log", ext: "", label: "GPS trip log", from: "—", summary: "no trips", missing: true },
        ref(contract, "contract", f?.data.contract_id, "Transport contract", contract?.data.title ?? ""),
      ];
    }
  }
  return [];
}

export const norm = (s: string) =>
  String(s ?? "")
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .map((t) => t.replace(/^([A-Z]*)0+(\d)/, "$1$2"))
    .join("");

export function duplicateOf(companyId: string, inv: Rec): Rec | undefined {
  return records(companyId, "purchase_invoice").find(
    (o) => o.id < inv.id && o.data.vendor === inv.data.vendor && Math.abs(Number(o.data.total) - Number(inv.data.total)) < 1 && (norm(o.data.invoice_no) === norm(inv.data.invoice_no) || (!!inv.data.po_no && o.data.po_no === inv.data.po_no)),
  );
}

/* ------------------------------------------------------------------ check */

export function check(companyId: string, kind: string, subject: any): Finding {
  const s = subject.ref as string;
  switch (kind) {
    case "gpu_invoice": {
      const line = record(companyId, "gpu_invoice_line", s)!;
      const d = line.data;
      const life = record(companyId, "instance_lifecycle", d.instance_id);
      const meter = record(companyId, "provider_meter", d.instance_id);
      const jobs = find(companyId, "job_log", (x) => x.instance_id === d.instance_id);
      const contract = record(companyId, "contract", d.contract_id);
      const billed = Number(d.hours);
      const lifeH = life ? Number(life.data.hours) : billed;
      const jobH = jobs.reduce((a, x) => a + Number(x.data.hours), 0);
      const idleBillable = contract?.data.terms?.idle_billable !== false;
      const billable = Math.min(billed, idleBillable ? lifeH : jobH);
      const unsupported = Math.max(0, billed - billable);
      const rate = Number(d.rate);
      const impact = unsupported * rate;
      const cites = [clause(contract, "3.1"), clause(contract, "4.2"), clause(contract, "4.3")].filter(Boolean) as Citation[];
      const clean = unsupported <= 0.0001;
      return {
        clean,
        verdict: clean ? "matches" : "not supported",
        headline: clean ? `${inr(d.amount)} matches what ran` : `${inr(impact)} of ${inr(d.amount)} is not supported`,
        rows: [
          { label: "Provider meter", sub: "What the provider says it metered", value: `${num(meter ? meter.data.hours : billed)} h`, delta: meter && Number(meter.data.hours) === billed ? "same as billed" : delta(Number(meter?.data.hours ?? billed), billed, " h"), tone: "warn", source: "provider_meter" },
          { label: "Instance lifetime", sub: "Provisioned to terminated (our cluster)", value: `${num(lifeH)} h`, delta: delta(lifeH, billed, " h"), tone: lifeH < billed ? "bad" : "ok", source: "instance_lifecycle" },
          { label: "Jobs running", sub: `${num(Math.max(0, lifeH - jobH))} h idle on the instance`, value: `${num(jobH)} h`, tone: "muted", source: "job_log" },
          { label: "Contract billable", sub: `At ${inr(rate)}/h${idleBillable ? ", idle time billable" : ""}`, value: `${num(billable)} h`, delta: delta(billable, billed, " h"), tone: billable < billed ? "bad" : "ok", source: "contract" },
        ],
        total: clean ? { label: "Supported by the contract", value: inr(d.amount), tone: "ok" } : { label: "Not supported by the contract", value: inr(impact), tone: "bad" },
        impact,
        trusted: clean
          ? "All three sources agree within the metering increment."
          : `Trusting our cluster's lifecycle record over the provider meter: §4.2 says termination ends billing, and the instance was terminated at ${life?.data.terminated_at}. ${idleBillable ? `The ${num(Math.max(0, lifeH - jobH))} idle hours before shutdown stay billable under §4.3, so we don't dispute them.` : ""}`,
        citations: cites,
        proposal: clean ? undefined : { action: "dispute", label: "Dispute with provider", amount: impact, counterparty: d.provider, text: `Dispute ${num(unsupported)} h (${inr(impact)}) on ${d.invoice_no} line ${line.ext_id}` },
        metrics: { billed, lifeH, jobH, billable, unsupported, rate },
        notes: contract?.data.terms?.subsidy_pct ? [`IndiaAI Mission subsidy of ${contract.data.terms.subsidy_pct}% applies to this contract — the subsidy claim must also be reduced by the disputed hours.`] : undefined,
      };
    }
    case "api_billing": {
      const inv = record(companyId, "customer_invoice", s)!;
      const d = inv.data;
      const meter = find(companyId, "api_meter", (x) => x.customer === d.customer && x.period === d.period)[0];
      const contract = record(companyId, "contract", d.contract_id);
      const metered = Number(meter?.data.tokens_m ?? d.tokens_m);
      const billed = Number(d.tokens_m);
      const rate = Number(d.rate_per_m);
      const commit = Number(contract?.data.terms?.min_commit_m ?? 0);
      const owedTokens = Math.max(metered, commit);
      const owed = owedTokens * rate;
      const diff = owed - Number(d.amount);
      const clean = Math.abs(diff) < Math.max(1, Number(d.amount) * 0.005);
      return {
        clean,
        verdict: clean ? "matches" : diff > 0 ? "under-billed" : "over-billed",
        headline: clean ? `${d.customer} billed correctly` : diff > 0 ? `${inr(diff)} not billed to ${d.customer}` : `${d.customer} over-billed by ${inr(-diff)}`,
        rows: [
          { label: "Invoiced", sub: `${d.invoice_no}`, value: `${num(billed)}M tokens`, tone: "muted", source: "customer_invoice" },
          { label: "Metered at gateway", sub: "Requests logged by the API gateway", value: `${num(metered)}M tokens`, delta: delta(metered, billed, "M"), tone: metered !== billed ? "bad" : "ok", source: "api_meter" },
          ...(commit ? [{ label: "Monthly commitment", sub: "Minimum in the contract", value: `${num(commit)}M tokens`, tone: (commit > metered ? "warn" : "muted") as Row["tone"], source: "contract" }] : []),
          { label: "Owed under contract", sub: `At ${inr(rate)}/M tokens`, value: inr(owed), delta: clean ? undefined : `${diff > 0 ? "+" : "−"}${inr(Math.abs(diff))}`, tone: clean ? "ok" : "bad", source: "contract" },
        ],
        total: clean ? { label: "Invoice matches usage", value: inr(d.amount), tone: "ok" } : { label: diff > 0 ? "Revenue leakage" : "Over-billing to refund", value: inr(Math.abs(diff)), tone: "bad" },
        impact: Math.abs(diff),
        trusted: "The API gateway meter is the system of record for usage: it logs every request with the customer's key. The invoice was generated from a nightly export that can miss late batches.",
        citations: [clause(contract, "2.1"), clause(contract, "2.3")].filter(Boolean) as Citation[],
        proposal: clean ? undefined : diff > 0
          ? { action: "supplementary_invoice", label: "Raise supplementary invoice", amount: diff, counterparty: d.customer, text: `Bill ${d.customer} ${inr(diff)} for ${num(owedTokens - billed)}M unbilled tokens (${d.period})` }
          : { action: "credit_note", label: "Issue credit note", amount: -diff, counterparty: d.customer, text: `Credit ${d.customer} ${inr(-diff)} for over-billing (${d.period})` },
        metrics: { metered, billed, commit, diff },
      };
    }
    case "itc_risk": {
      const inv = record(companyId, "purchase_invoice", s)!;
      const d = inv.data;
      const b = find(companyId, "gstr2b", (x) => norm(x.invoice_no) === norm(d.invoice_no) && x.gstin === d.gstin)[0];
      const gst = Number(d.gst);
      const reported = b ? Number(b.data.gst) : 0;
      const atRisk = Math.max(0, gst - reported);
      const clean = atRisk < 1;
      const msme = d.msme === true || d.msme === "yes" || d.msme === "true";
      return {
        clean,
        verdict: clean ? "credit safe" : "credit at risk",
        headline: clean ? `${inr(gst)} input credit is safe` : `${inr(atRisk)} of input tax credit is at risk`,
        rows: [
          { label: "GST on invoice", sub: `${d.vendor} · ${d.gstin}`, value: inr(gst), tone: "muted", source: "purchase_invoice" },
          { label: "Reported in GSTR-2B", sub: b ? "Supplier filed GSTR-1" : "Supplier has not filed this invoice", value: inr(reported), delta: delta(reported, gst, ""), tone: clean ? "ok" : "bad", source: "gstr2b" },
          { label: "Taxable value", sub: "Not affected", value: inr(d.taxable), tone: "muted", source: "purchase_invoice" },
          ...(msme ? [{ label: "MSME supplier", sub: "Must be paid within 45 days (Sec 43B(h))", value: d.date, tone: "warn" as const, source: "purchase_invoice" }] : []),
        ],
        total: clean ? { label: "Credit can be claimed", value: inr(gst), tone: "ok" } : { label: "Hold until supplier files", value: inr(atRisk), tone: "bad" },
        impact: atRisk,
        trusted: "GSTR-2B is what the GST portal will let us claim, so it wins over the invoice. Sec 16(2)(aa) of the CGST Act only allows credit that appears in 2B.",
        citations: [
          { id: "CGST §16(2)(aa)", title: "Credit only if reported by supplier", text: "Input tax credit is available only when the supplier has furnished the invoice in GSTR-1 and it is communicated in GSTR-2B." },
          ...(msme ? [{ id: "IT Act §43B(h)", title: "MSME payment within 45 days", text: "Amounts owed to micro and small enterprises are deductible only when paid within the time in MSMED Act §15 (max 45 days)." }] : []),
        ],
        proposal: clean ? undefined : { action: "hold_gst", label: msme ? "Pay base now, hold GST" : "Hold GST portion", amount: atRisk, counterparty: d.vendor, text: msme ? `Pay ${inr(Number(d.taxable))} now to stay within 45 days, hold ${inr(atRisk)} GST until ${d.vendor} files` : `Hold ${inr(atRisk)} from ${d.invoice_no} until ${d.vendor} files GSTR-1` },
        metrics: { gst, reported, atRisk, msme: msme ? 1 : 0 },
        notes: msme ? ["Holding the whole invoice would breach the 45-day MSME rule and lose the expense deduction, so only the GST portion is held."] : undefined,
      };
    }
    case "three_way": {
      const inv = record(companyId, "purchase_invoice", s)!;
      const d = inv.data;
      const po = record(companyId, "po", d.po_no);
      const grns = find(companyId, "grn", (x) => x.po_no === d.po_no);
      const received = grns.reduce((a, g) => a + Number(g.data.qty_received), 0);
      const poQty = Number(po?.data.qty ?? d.qty);
      const poPrice = Number(po?.data.unit_price ?? d.unit_price);
      const qty = Number(d.qty);
      const price = Number(d.unit_price);
      const allowedQty = Math.min(qty, received, poQty);
      const allowed = allowedQty * poPrice;
      const taxable = Number(d.taxable ?? qty * price);
      const variance = Math.max(0, taxable - allowed);
      const clean = variance < 1;
      return {
        clean,
        verdict: clean ? "matched" : "variance",
        headline: clean ? `${d.invoice_no} matches PO and receipt` : `${inr(variance)} billed beyond what was ordered and received`,
        rows: [
          { label: "Invoiced", sub: `${num(qty)} × ${inr(price, { decimals: true })}`, value: inr(taxable), tone: "muted", source: "purchase_invoice" },
          { label: "Ordered (PO)", sub: `${num(poQty)} × ${inr(poPrice, { decimals: true })}`, value: inr(poQty * poPrice), delta: price !== poPrice ? `price ${price > poPrice ? "+" : "−"}${inr(Math.abs(price - poPrice), { decimals: true })}/unit` : undefined, tone: price > poPrice ? "bad" : "ok", source: "po" },
          { label: "Received (GRN)", sub: `${grns.length} receipt(s)`, value: `${num(received)} units`, delta: delta(received, qty, " units"), tone: received < qty ? "bad" : "ok", source: "grn" },
          { label: "Payable", sub: "Lower of invoiced, ordered, received × PO price", value: inr(allowed), tone: clean ? "ok" : "bad" },
        ],
        total: clean ? { label: "Cleared for payment", value: inr(taxable), tone: "ok" } : { label: "Short-pay", value: inr(variance), tone: "bad" },
        impact: variance,
        trusted: "The PO price is the agreed price and the GRN is what our stores physically counted, so both beat the supplier's invoice.",
        citations: [{ id: "AP-3WAY", title: "Three-way match", text: "Pay the lower of invoiced, ordered and received quantity, at the PO price." }],
        proposal: clean ? undefined : { action: "short_pay", label: "Short-pay and notify supplier", amount: variance, counterparty: d.vendor, text: `Pay ${inr(allowed)} on ${d.invoice_no}, short-pay ${inr(variance)} with a debit note` },
        metrics: { qty, received, poQty, price, poPrice, variance },
      };
    }
    case "duplicate_invoice": {
      const inv = record(companyId, "purchase_invoice", s)!;
      const twin = duplicateOf(companyId, inv);
      const total = Number(inv.data.total);
      return {
        clean: !twin,
        verdict: twin ? "duplicate" : "unique",
        headline: twin ? `${inr(total)} would be paid twice` : "No duplicate found",
        rows: twin
          ? [
              { label: "This invoice", sub: `${inv.data.invoice_no} · ${inv.data.date}`, value: inr(total), tone: "bad", source: "purchase_invoice" },
              { label: "Already booked", sub: `${twin.data.invoice_no} · ${twin.data.date}`, value: inr(Number(twin.data.total)), tone: "muted", source: "purchase_invoice" },
              { label: "Same supplier, same PO", sub: `${inv.data.vendor} · ${inv.data.po_no}`, value: "match", tone: "bad" },
            ]
          : [],
        total: twin ? { label: "Block payment", value: inr(total), tone: "bad" } : undefined,
        impact: twin ? total : 0,
        trusted: twin ? `Invoice numbers normalise to the same value (${norm(inv.data.invoice_no)}), the amount and PO match, so this is a re-submission.` : "",
        citations: [{ id: "AP-DUP", title: "Duplicate check", text: "Same supplier, normalised invoice number or PO, and amount within ₹1 is treated as a duplicate." }],
        proposal: twin ? { action: "block", label: "Block duplicate payment", amount: total, counterparty: inv.data.vendor, text: `Block ${inv.data.invoice_no}; already booked as ${twin.data.invoice_no}` } : undefined,
        metrics: { total },
      };
    }
    case "scheme_claim": {
      const c = record(companyId, "scheme_claim", s)!;
      const d = c.data;
      const sales = find(companyId, "secondary_sales", (x) => x.distributor === d.distributor && x.scheme === d.scheme && x.period === d.period)[0];
      const claimed = Number(d.cases_claimed);
      const sold = Number(sales?.data.cases_sold ?? 0);
      const supported = Math.min(claimed, sold);
      const excess = claimed - supported;
      const rate = Number(d.rate_per_case);
      const impact = excess * rate;
      const pct = claimed ? (excess / claimed) * 100 : 0;
      const clean = excess <= 0;
      return {
        clean,
        verdict: clean ? "supported" : "over-claimed",
        headline: clean ? `${d.distributor}'s claim is supported` : `${num(excess)} of ${num(claimed)} cases are not supported`,
        rows: [
          { label: "Claimed", sub: `${d.scheme} · ${d.period}`, value: `${num(claimed)} cases`, tone: "muted", source: "scheme_claim" },
          { label: "Sold to retailers", sub: "Distributor management system", value: `${num(sold)} cases`, delta: delta(sold, claimed, " cases"), tone: sold < claimed ? "bad" : "ok", source: "secondary_sales" },
          { label: "Excess", sub: `${pct.toFixed(1)}% of the claim`, value: `${num(excess)} cases`, tone: excess ? "bad" : "ok" },
          { label: "Payable", sub: `At ${inr(rate)}/case`, value: inr(supported * rate), tone: "ok" },
        ],
        total: clean ? { label: "Credit in full", value: inr(claimed * rate), tone: "ok" } : { label: "Not supported", value: inr(impact), tone: "bad" },
        impact,
        trusted: "Secondary sales from the DMS are invoice-level and tied to retailer GSTINs, so they beat the distributor's self-reported claim sheet.",
        citations: [{ id: `${d.scheme}`, title: "Scheme terms", text: `${inr(rate)} per case on secondary sales made during ${d.period}.` }],
        proposal: clean ? undefined : { action: "partial_credit", label: "Credit supported cases only", amount: supported * rate, counterparty: d.distributor, text: `Issue credit note for ${num(supported)} cases (${inr(supported * rate)}); reject ${num(excess)} cases (${inr(impact)})` },
        metrics: { claimed, sold, supported, excess, pct, rate },
      };
    }
    case "milk_bill": {
      const b = record(companyId, "milk_bill", s)!;
      const d = b.data;
      const q = find(companyId, "milk_quality", (x) => x.society === d.society && x.period === d.period)[0];
      const contract = record(companyId, "contract", d.contract_id);
      const t = contract?.data.terms ?? { fat_rate: 800, snf_rate: 530 };
      const pay = (litres: number, fat: number, snf: number) => {
        const kg = litres * 1.03;
        return (kg * fat) / 100 * t.fat_rate + (kg * snf) / 100 * t.snf_rate;
      };
      const litres = Number(q?.data.litres_received ?? d.litres);
      const fat = Number(q?.data.avg_fat ?? d.fat);
      const snf = Number(q?.data.avg_snf ?? d.snf);
      const owed = pay(litres, fat, snf);
      const diff = Number(d.amount) - owed;
      const clean = Math.abs(diff) < Math.max(50, owed * 0.002);
      return {
        clean,
        verdict: clean ? "matches lab" : diff > 0 ? "over-billed" : "under-paid",
        headline: clean ? `${d.society} bill matches the lab` : diff > 0 ? `${inr(diff)} more than the lab results support` : `Society under-paid by ${inr(-diff)}`,
        rows: [
          { label: "Litres", sub: "Billed vs received at chilling centre", value: `${num(litres)} L`, delta: delta(litres, Number(d.litres), " L"), tone: litres < Number(d.litres) ? "bad" : "ok", source: "milk_quality" },
          { label: "Fat %", sub: "Billed vs lab test", value: `${fat}%`, delta: delta(fat, Number(d.fat), " pts"), tone: fat < Number(d.fat) ? "bad" : "ok", source: "milk_quality" },
          { label: "SNF %", sub: "Billed vs lab test", value: `${snf}%`, delta: delta(snf, Number(d.snf), " pts"), tone: snf < Number(d.snf) ? "bad" : "ok", source: "milk_quality" },
          { label: "Payable at price chart", sub: `₹${t.fat_rate}/kg fat, ₹${t.snf_rate}/kg SNF`, value: inr(owed), delta: clean ? undefined : `${diff > 0 ? "−" : "+"}${inr(Math.abs(diff))}`, tone: clean ? "ok" : "bad", source: "contract" },
        ],
        total: clean ? { label: "Pay as billed", value: inr(d.amount), tone: "ok" } : { label: diff > 0 ? "Over-billed" : "Owed to society", value: inr(Math.abs(diff)), tone: diff > 0 ? "bad" : "warn" },
        impact: Math.abs(diff),
        trusted: "The chilling-centre lab tests every can with a calibrated milko-tester; the society's bill uses its own counter readings, so the lab wins.",
        citations: [clause(contract, "1"), clause(contract, "3")].filter(Boolean) as Citation[],
        proposal: clean ? undefined : diff > 0
          ? { action: "short_pay", label: "Pay on lab values", amount: owed, counterparty: d.society, text: `Pay ${inr(owed)} on lab values; recover ${inr(diff)} from ${d.society}` }
          : { action: "top_up", label: "Pay the society the difference", amount: -diff, counterparty: d.society, text: `Top up ${d.society} by ${inr(-diff)}` },
        metrics: { litres, fat, snf, owed, diff },
      };
    }
    case "freight": {
      const f = record(companyId, "freight_invoice", s)!;
      const d = f.data;
      const trips = find(companyId, "trip_log", (x) => x.transporter === d.transporter && x.period === d.period);
      const contract = record(companyId, "contract", d.contract_id);
      const rate = Number(contract?.data.terms?.rate_per_km ?? d.rate_per_km);
      const surchargeAllowed = contract?.data.terms?.surcharge_allowed === true;
      const km = trips.reduce((a, t) => a + Number(t.data.km), 0);
      const owed = km * rate + (surchargeAllowed ? Number(d.surcharge ?? 0) : 0);
      const diff = Number(d.amount) - owed;
      const clean = diff < 1;
      return {
        clean,
        verdict: clean ? "matches trips" : "over-billed",
        headline: clean ? `${d.transporter} bill matches GPS trips` : `${inr(diff)} of ${inr(d.amount)} is not supported`,
        rows: [
          { label: "Trips", sub: "Billed vs GPS log", value: `${trips.length}`, delta: delta(trips.length, Number(d.trips), ""), tone: trips.length < Number(d.trips) ? "bad" : "ok", source: "trip_log" },
          { label: "Kilometres", sub: "Billed vs GPS log", value: `${num(km)} km`, delta: delta(km, Number(d.km), " km"), tone: km < Number(d.km) ? "bad" : "ok", source: "trip_log" },
          { label: "Rate", sub: d.rate_per_km !== rate ? `Billed at ₹${d.rate_per_km}/km` : "As contracted", value: `₹${rate}/km`, tone: Number(d.rate_per_km) > rate ? "bad" : "ok", source: "contract" },
          ...(Number(d.surcharge) ? [{ label: "Reefer surcharge", sub: surchargeAllowed ? "Allowed by contract" : "Not in the contract", value: inr(Number(d.surcharge)), tone: (surchargeAllowed ? "ok" : "bad") as Row["tone"], source: "contract" }] : []),
        ],
        total: clean ? { label: "Pay as billed", value: inr(d.amount), tone: "ok" } : { label: "Not supported", value: inr(diff), tone: "bad" },
        impact: Math.max(0, diff),
        trusted: "GPS trip logs come from the truck telematics, not the transporter, so they are trusted for trips and kilometres. Rates come from the signed contract.",
        citations: [clause(contract, "2"), clause(contract, "5")].filter(Boolean) as Citation[],
        proposal: clean ? undefined : { action: "short_pay", label: "Short-pay transporter", amount: diff, counterparty: d.transporter, text: `Pay ${inr(owed)}; dispute ${inr(diff)} with ${d.transporter}` },
        metrics: { km, trips: trips.length, owed, diff },
      };
    }
  }
  return { clean: true, verdict: "n/a", headline: "Nothing to check", rows: [], impact: 0, trusted: "", citations: [], metrics: {} };
}

/** Which records start a case, and what kind of case. */
export function triggerFor(companyId: string, rec: Rec): { kind: string; title: string; amount: number; period?: string } | null {
  const d = rec.data;
  switch (rec.kind) {
    case "gpu_invoice_line":
      return { kind: "gpu_invoice", title: `${d.provider} ${d.gpu_type ?? "GPU"} · ${d.instance_id}`, amount: Number(d.amount), period: d.period };
    case "customer_invoice":
      return { kind: "api_billing", title: `${d.customer} API usage · ${d.period}`, amount: Number(d.amount), period: d.period };
    case "purchase_invoice": {
      if (duplicateOf(companyId, rec)) return { kind: "duplicate_invoice", title: `${d.vendor} · ${d.invoice_no}`, amount: Number(d.total), period: d.date?.slice(0, 7) };
      const has2b = records(companyId, "gstr2b").length > 0;
      const in2b = find(companyId, "gstr2b", (x) => norm(x.invoice_no) === norm(d.invoice_no) && x.gstin === d.gstin).length > 0;
      if (has2b && !in2b) return { kind: "itc_risk", title: `${d.vendor} · ${d.invoice_no}`, amount: Number(d.total), period: d.date?.slice(0, 7) };
      if (d.po_no) return { kind: "three_way", title: `${d.vendor} · ${d.invoice_no}`, amount: Number(d.total), period: d.date?.slice(0, 7) };
      return null;
    }
    case "scheme_claim":
      return { kind: "scheme_claim", title: `${d.distributor} · ${d.scheme}`, amount: Number(d.amount), period: d.period };
    case "milk_bill":
      return { kind: "milk_bill", title: `${d.society} · ${d.period}`, amount: Number(d.amount), period: d.period };
    case "freight_invoice":
      return { kind: "freight", title: `${d.transporter} · ${d.invoice_no}`, amount: Number(d.amount), period: d.period };
  }
  return null;
}
