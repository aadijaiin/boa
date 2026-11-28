/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Simulated demo data. Sarvam AI and Amul are real organisations; every record
 * here is made up and the UI says so. Each planted case has an expected outcome
 * (see `answer`) used by the eval.
 */

export type SeedRecord = { kind: string; ext_id: string; data: any; source?: string };
export type Scenario = { id: string; title: string; description: string; records: SeedRecord[]; answer?: Answer };
export type Answer = { kind: string; clean: boolean; impact?: number; decision?: "ask" | "accept" | "auto" };

export type CompanySeed = {
  id: string;
  name: string;
  tagline: string;
  industry: string;
  controller: string;
  disclaimer: string;
  profile: any;
  sources: { id: string; type: string; name: string; detail: string }[];
  agents: { archetype: string; name?: string; role?: string; reason: string }[];
  kg: { nodes: { id: string; type: string; label: string; detail?: string }[]; edges: [string, string, string][] };
  base: SeedRecord[];
  feed: SeedRecord[][];
  scenarios: Scenario[];
  answers: Record<string, Answer>; // keyed by trigger ext_id
  history: { vendor: string; kind: string; variance: number; outcome: "accepted" | "disputed"; period: string }[];
  precedents: { id: string; kind: string; note: string; data: any; period: string; title: string }[];
  policies: { key: string; kind: string; title: string; description: string; params: any; status: "APPROVED" | "PROPOSED"; origin: string; evidence: any[] }[];
  interview: { q: string; a: string }[];
};

/* ===================================================================== SARVAM */

const yottaContract = {
  contract_id: "YTA-MSA-2025-114",
  counterparty: "Yotta Data Services",
  title: "Yotta Shakti Cloud — Master Services Agreement",
  terms: { idle_billable: true, subsidy_pct: 40, rate: 15500 },
  clauses: [
    { id: "3.1", title: "Rates", text: "8× H100 SXM nodes are billed at ₹15,500 per node-hour." },
    { id: "4.1", title: "Metering increment", text: "Usage is metered in one-hour increments; a started hour is billable." },
    { id: "4.2", title: "Termination ends billing", text: "Charges stop when the Customer terminates the instance through the console or API." },
    { id: "4.3", title: "Idle time", text: "Time an instance is running but not executing workloads is billable." },
    { id: "9.2", title: "IndiaAI Mission subsidy", text: "Compute allocated under the IndiaAI Mission is invoiced net of the 40% government subsidy." },
  ],
};
const e2eContract = {
  contract_id: "E2E-SA-2026-007",
  counterparty: "E2E Networks",
  title: "E2E Networks — Cloud GPU Service Agreement",
  terms: { idle_billable: true, rate: 9800 },
  clauses: [
    { id: "3.1", title: "Rates", text: "8× H200 nodes at ₹9,800 per node-hour." },
    { id: "4.2", title: "Termination ends billing", text: "Billing ends at instance deletion." },
    { id: "4.3", title: "Idle time", text: "Reserved instances are billable while running, whether or not in use." },
  ],
};
const awsContract = {
  contract_id: "AWS-EDP-2026",
  counterparty: "Amazon Web Services",
  title: "AWS Enterprise Discount Program",
  terms: { idle_billable: true, rate: 8200 },
  clauses: [{ id: "3.1", title: "Rates", text: "p5.48xlarge at ₹8,200 per instance-hour after EDP discount." }, { id: "4.2", title: "Termination ends billing", text: "Billing stops on instance termination." }],
};
const meridianContract = {
  contract_id: "SRV-ENT-031",
  counterparty: "Meridian Bank",
  title: "Sarvam API — Enterprise Order Form (Meridian Bank)",
  terms: { min_commit_m: 0 },
  clauses: [
    { id: "2.1", title: "Usage fees", text: "Sarvam-M and Bulbul API usage at ₹600 per million tokens, measured by Sarvam's API gateway." },
    { id: "2.3", title: "Measurement", text: "Sarvam's gateway logs are the system of record for usage." },
  ],
};
const nimbusContract = {
  contract_id: "SRV-ENT-044",
  counterparty: "Nimbus Telecom",
  title: "Sarvam API — Enterprise Order Form (Nimbus Telecom)",
  terms: { min_commit_m: 3000 },
  clauses: [
    { id: "2.1", title: "Usage fees", text: "₹600 per million tokens." },
    { id: "2.3", title: "Minimum commitment", text: "Customer commits to 3,000M tokens per month; shortfall is billed at the same rate." },
  ],
};
const swasthyaContract = { ...meridianContract, contract_id: "SRV-ENT-052", counterparty: "Swasthya Health", title: "Sarvam API — Order Form (Swasthya Health)" };

export const SARVAM: CompanySeed = {
  id: "sarvam",
  name: "Sarvam AI",
  tagline: "Full-stack sovereign AI lab, Bengaluru",
  industry: "AI research lab",
  controller: "You",
  disclaimer: "Simulated demo. Not affiliated with Sarvam AI; every record is made up.",
  profile: {
    hq: "Bengaluru",
    people: "~150",
    summary: "Trains Indic foundation models on rented GPU clusters (Yotta, E2E, AWS), sells API access to enterprises, and receives subsidised compute under the IndiaAI Mission.",
    metricsTitle: "Compute budgets",
    period: "Nov 2026 · day 28 of 30",
    metrics: [
      { label: "Pre-training (Yotta)", value: 29400000, budget: 35000000 },
      { label: "Fine-tuning (E2E)", value: 6100000, budget: 8000000 },
      { label: "Inference (AWS)", value: 3900000, budget: 4500000 },
      { label: "Speech models", value: 2700000, budget: 3000000 },
    ],
    pnlBasis: "Management accounts from Tally (simulated). Nov is month-to-date, day 28 of 30.",
    pnl: [
      { month: "2026-06", revenue: 84000000, cogs: 39500000, opex: 61000000, lines: { compute: 39500000, people: 46000000, other_opex: 15000000 } },
      { month: "2026-07", revenue: 92000000, cogs: 40800000, opex: 62500000, lines: { compute: 40800000, people: 47000000, other_opex: 15500000 } },
      { month: "2026-08", revenue: 101000000, cogs: 41900000, opex: 63000000, lines: { compute: 41900000, people: 47500000, other_opex: 15500000 } },
      { month: "2026-09", revenue: 109000000, cogs: 43600000, opex: 64800000, lines: { compute: 43600000, people: 48800000, other_opex: 16000000 } },
      { month: "2026-10", revenue: 121000000, cogs: 44200000, opex: 66000000, lines: { compute: 44200000, people: 49500000, other_opex: 16500000 } },
      { month: "2026-11", revenue: 118000000, cogs: 42100000, opex: 61500000, lines: { compute: 42100000, people: 46000000, other_opex: 15500000 }, mtd: true },
    ],
    asks: ["Where are we overbilled most?", "What's our MoM profit?", "How long will our cash last?", "Who owes us the most?"],
  },
  sources: [
    { id: "src-yotta", type: "csv", name: "Yotta billing export", detail: "CSV, invoice lines per node" },
    { id: "src-e2e", type: "pdf", name: "E2E Networks invoices", detail: "PDF invoices" },
    { id: "src-aws", type: "csv", name: "AWS Cost & Usage Report", detail: "CUR export" },
    { id: "src-cluster", type: "postgres", name: "Cluster controller DB", detail: "Postgres · instance lifecycle" },
    { id: "src-slurm", type: "csv", name: "Slurm job accounting", detail: "sacct export" },
    { id: "src-gateway", type: "postgres", name: "API gateway meter", detail: "Postgres · usage per key" },
    { id: "src-books", type: "tally", name: "Tally Prime ledger", detail: "XML export" },
    { id: "src-gst", type: "sheet", name: "GSTR-2B (GST portal)", detail: "Monthly download" },
    { id: "src-contracts", type: "pdf", name: "Contracts folder", detail: "MSAs and order forms" },
  ],
  agents: [
    { archetype: "steward", reason: "Nine sources that disagree on hours and usage" },
    { archetype: "compute_auditor", reason: "GPU rental is the largest cost; providers bill past shutdown" },
    { archetype: "revenue_assurance", reason: "API revenue is invoiced from a nightly export that misses usage" },
    { archetype: "contract_analyst", reason: "Every provider and customer has a different contract" },
    { archetype: "tax_compliance", name: "GST & TDS Desk", reason: "Data-labelling vendors are MSMEs; GST credit depends on their filing" },
    { archetype: "liaison", reason: "Disputes and supplementary invoices need follow-through" },
    { archetype: "controls_lead", reason: "Keeps the rulebook and learns from the controller's calls" },
  ],
  kg: {
    nodes: [
      { id: "co", type: "company", label: "Sarvam AI", detail: "Sovereign AI lab, Bengaluru" },
      { id: "d-research", type: "department", label: "Research" },
      { id: "d-platform", type: "department", label: "API Platform" },
      { id: "d-finance", type: "department", label: "Finance" },
      { id: "r-controller", type: "role", label: "Financial Controller", detail: "Approves disputes > ₹50K" },
      { id: "r-cfo", type: "role", label: "CFO", detail: "Escalations > ₹25L" },
      { id: "p-compute", type: "process", label: "GPU payables" },
      { id: "p-revenue", type: "process", label: "API billing" },
      { id: "p-gst", type: "process", label: "GST & TDS" },
      { id: "p-subsidy", type: "process", label: "IndiaAI subsidy claims" },
      { id: "v-yotta", type: "vendor", label: "Yotta Shakti Cloud" },
      { id: "v-e2e", type: "vendor", label: "E2E Networks" },
      { id: "v-aws", type: "vendor", label: "AWS" },
      { id: "v-annotate", type: "vendor", label: "Annotate Labs (MSME)" },
      { id: "c-meridian", type: "customer", label: "Meridian Bank" },
      { id: "c-nimbus", type: "customer", label: "Nimbus Telecom" },
      { id: "c-swasthya", type: "customer", label: "Swasthya Health" },
      { id: "s-cluster", type: "system", label: "Cluster controller" },
      { id: "s-slurm", type: "system", label: "Slurm" },
      { id: "s-gateway", type: "system", label: "API gateway" },
      { id: "s-tally", type: "system", label: "Tally Prime" },
      { id: "s-gst", type: "system", label: "GST portal" },
      { id: "pol-mat", type: "policy", label: "Materiality ₹50K" },
      { id: "m-burn", type: "metric", label: "Compute burn ₹4.2Cr/mo" },
    ],
    edges: [
      ["co", "d-research", "has"], ["co", "d-platform", "has"], ["co", "d-finance", "has"],
      ["d-finance", "r-controller", "staffed by"], ["d-finance", "r-cfo", "led by"],
      ["d-research", "p-compute", "consumes"], ["d-platform", "p-revenue", "runs"], ["d-finance", "p-gst", "owns"], ["d-finance", "p-subsidy", "owns"],
      ["p-compute", "v-yotta", "pays"], ["p-compute", "v-e2e", "pays"], ["p-compute", "v-aws", "pays"],
      ["p-revenue", "c-meridian", "bills"], ["p-revenue", "c-nimbus", "bills"], ["p-revenue", "c-swasthya", "bills"],
      ["p-gst", "v-annotate", "withholds"], ["p-subsidy", "v-yotta", "via"],
      ["p-compute", "s-cluster", "evidence"], ["p-compute", "s-slurm", "evidence"], ["p-revenue", "s-gateway", "evidence"],
      ["p-gst", "s-gst", "evidence"], ["d-finance", "s-tally", "books in"], ["p-compute", "pol-mat", "governed by"], ["p-compute", "m-burn", "drives"],
    ],
  },
  base: [
    { kind: "contract", ext_id: yottaContract.contract_id, data: yottaContract, source: "src-contracts" },
    { kind: "contract", ext_id: e2eContract.contract_id, data: e2eContract, source: "src-contracts" },
    { kind: "contract", ext_id: awsContract.contract_id, data: awsContract, source: "src-contracts" },
    { kind: "contract", ext_id: meridianContract.contract_id, data: meridianContract, source: "src-contracts" },
    { kind: "contract", ext_id: nimbusContract.contract_id, data: nimbusContract, source: "src-contracts" },
    { kind: "contract", ext_id: swasthyaContract.contract_id, data: swasthyaContract, source: "src-contracts" },
    // lifecycles
    { kind: "instance_lifecycle", ext_id: "yta-h100-n17", data: { instance_id: "yta-h100-n17", provider: "Yotta", provisioned_at: "2026-11-01 00:00", terminated_at: "2026-11-26 00:00", hours: 600 }, source: "src-cluster" },
    { kind: "instance_lifecycle", ext_id: "yta-h100-n09", data: { instance_id: "yta-h100-n09", provider: "Yotta", provisioned_at: "2026-11-01 00:00", terminated_at: "running", hours: 720 }, source: "src-cluster" },
    { kind: "instance_lifecycle", ext_id: "e2e-h200-04", data: { instance_id: "e2e-h200-04", provider: "E2E", provisioned_at: "2026-11-10 06:00", terminated_at: "2026-11-24 06:00", hours: 336 }, source: "src-cluster" },
    { kind: "instance_lifecycle", ext_id: "aws-p5-21", data: { instance_id: "aws-p5-21", provider: "AWS", provisioned_at: "2026-11-18 00:00", terminated_at: "2026-11-22 00:00", hours: 96 }, source: "src-cluster" },
    { kind: "instance_lifecycle", ext_id: "yta-h100-n22", data: { instance_id: "yta-h100-n22", provider: "Yotta", provisioned_at: "2026-11-05 00:00", terminated_at: "2026-11-25 12:00", hours: 492 }, source: "src-cluster" },
    // meters
    { kind: "provider_meter", ext_id: "yta-h100-n17", data: { instance_id: "yta-h100-n17", provider: "Yotta", hours: 720 }, source: "src-yotta" },
    { kind: "provider_meter", ext_id: "yta-h100-n09", data: { instance_id: "yta-h100-n09", provider: "Yotta", hours: 720 }, source: "src-yotta" },
    { kind: "provider_meter", ext_id: "e2e-h200-04", data: { instance_id: "e2e-h200-04", provider: "E2E", hours: 340 }, source: "src-e2e" },
    { kind: "provider_meter", ext_id: "aws-p5-21", data: { instance_id: "aws-p5-21", provider: "AWS", hours: 96 }, source: "src-aws" },
    { kind: "provider_meter", ext_id: "yta-h100-n22", data: { instance_id: "yta-h100-n22", provider: "Yotta", hours: 498 }, source: "src-yotta" },
    // jobs
    { kind: "job_log", ext_id: "JOB-88121", data: { job_id: "JOB-88121", instance_id: "yta-h100-n17", team: "Pre-training", hours: 412 }, source: "src-slurm" },
    { kind: "job_log", ext_id: "JOB-88177", data: { job_id: "JOB-88177", instance_id: "yta-h100-n17", team: "Pre-training", hours: 148 }, source: "src-slurm" },
    { kind: "job_log", ext_id: "JOB-88002", data: { job_id: "JOB-88002", instance_id: "yta-h100-n09", team: "Speech", hours: 690 }, source: "src-slurm" },
    { kind: "job_log", ext_id: "JOB-88310", data: { job_id: "JOB-88310", instance_id: "e2e-h200-04", team: "Fine-tuning", hours: 330 }, source: "src-slurm" },
    { kind: "job_log", ext_id: "JOB-88455", data: { job_id: "JOB-88455", instance_id: "aws-p5-21", team: "Inference", hours: 94 }, source: "src-slurm" },
    { kind: "job_log", ext_id: "JOB-88501", data: { job_id: "JOB-88501", instance_id: "yta-h100-n22", team: "Pre-training", hours: 470 }, source: "src-slurm" },
    // api meters
    { kind: "api_meter", ext_id: "MTR-meridian-2026-10", data: { meter_id: "MTR-meridian-2026-10", customer: "Meridian Bank", period: "Oct 2026", tokens_m: 9050 }, source: "src-gateway" },
    { kind: "api_meter", ext_id: "MTR-nimbus-2026-10", data: { meter_id: "MTR-nimbus-2026-10", customer: "Nimbus Telecom", period: "Oct 2026", tokens_m: 2400 }, source: "src-gateway" },
    { kind: "api_meter", ext_id: "MTR-swasthya-2026-10", data: { meter_id: "MTR-swasthya-2026-10", customer: "Swasthya Health", period: "Oct 2026", tokens_m: 1260 }, source: "src-gateway" },
    // gstr2b
    { kind: "gstr2b", ext_id: "2B-YTA-2610", data: { ref: "2B-YTA-2610", invoice_no: "YTA/26-27/1022", gstin: "27AAACY1234F1Z9", taxable: 4200000, gst: 756000 }, source: "src-gst" },
  ],
  feed: [
    [{ kind: "gpu_invoice_line", ext_id: "YTA-2611-L2", data: { line_id: "YTA-2611-L2", invoice_no: "YTA/26-27/1148", provider: "Yotta Shakti Cloud", instance_id: "yta-h100-n09", gpu_type: "8×H100", gpus: 8, hours: 720, rate: 15500, amount: 11160000, period: "Nov 2026", contract_id: "YTA-MSA-2025-114" }, source: "src-yotta" }],
    [{ kind: "gpu_invoice_line", ext_id: "YTA-2611-L4", data: { line_id: "YTA-2611-L4", invoice_no: "YTA/26-27/1148", provider: "Yotta Shakti Cloud", instance_id: "yta-h100-n17", gpu_type: "8×H100", gpus: 8, hours: 720, rate: 15500, amount: 11160000, period: "Nov 2026", contract_id: "YTA-MSA-2025-114" }, source: "src-yotta" }],
    [{ kind: "customer_invoice", ext_id: "SRV-INV-2610-031", data: { invoice_no: "SRV-INV-2610-031", customer: "Meridian Bank", period: "Oct 2026", tokens_m: 8200, rate_per_m: 600, amount: 4920000, contract_id: "SRV-ENT-031" }, source: "src-books" }],
    [{ kind: "gpu_invoice_line", ext_id: "E2E-2611-07", data: { line_id: "E2E-2611-07", invoice_no: "E2E/INV/77120", provider: "E2E Networks", instance_id: "e2e-h200-04", gpu_type: "8×H200", gpus: 8, hours: 340, rate: 9800, amount: 3332000, period: "Nov 2026", contract_id: "E2E-SA-2026-007" }, source: "src-e2e" }],
    [{ kind: "purchase_invoice", ext_id: "ANL/2026/311", data: { invoice_no: "ANL/2026/311", vendor: "Annotate Labs", gstin: "29AAKCA5521K1ZQ", date: "2026-11-12", item: "Indic speech transcription (12,000 hrs)", qty: 12000, unit_price: 70, taxable: 840000, gst: 151200, total: 991200, msme: true }, source: "src-books" }],
    [{ kind: "customer_invoice", ext_id: "SRV-INV-2610-044", data: { invoice_no: "SRV-INV-2610-044", customer: "Nimbus Telecom", period: "Oct 2026", tokens_m: 3000, rate_per_m: 600, amount: 1800000, contract_id: "SRV-ENT-044" }, source: "src-books" }],
    [{ kind: "gpu_invoice_line", ext_id: "AWS-2611-p5", data: { line_id: "AWS-2611-p5", invoice_no: "AWS-IN-2611-55", provider: "AWS", instance_id: "aws-p5-21", gpu_type: "p5.48xlarge", gpus: 8, hours: 96, rate: 8200, amount: 787200, period: "Nov 2026", contract_id: "AWS-EDP-2026" }, source: "src-aws" }],
    [{ kind: "customer_invoice", ext_id: "SRV-INV-2610-052", data: { invoice_no: "SRV-INV-2610-052", customer: "Swasthya Health", period: "Oct 2026", tokens_m: 1260, rate_per_m: 600, amount: 756000, contract_id: "SRV-ENT-052" }, source: "src-books" }],
  ],
  scenarios: [
    {
      id: "sarvam-n22",
      title: "Yotta billed 6 h past shutdown on n22",
      description: "Node yta-h100-n22 was terminated on 25 Nov 12:00; Yotta's line bills 498 h against 492 h of lifetime.",
      records: [{ kind: "gpu_invoice_line", ext_id: "YTA-2611-L7", data: { line_id: "YTA-2611-L7", invoice_no: "YTA/26-27/1148", provider: "Yotta Shakti Cloud", instance_id: "yta-h100-n22", gpu_type: "8×H100", gpus: 8, hours: 498, rate: 15500, amount: 7719000, period: "Nov 2026", contract_id: "YTA-MSA-2025-114" }, source: "src-yotta" }],
      answer: { kind: "gpu_invoice", clean: false, impact: 93000, decision: "ask" },
    },
    {
      id: "sarvam-dup",
      title: "Annotate Labs re-sends invoice 311 as 0311",
      description: "Same vendor, same amount, invoice number with a leading zero.",
      records: [{ kind: "purchase_invoice", ext_id: "ANL/2026/0311", data: { invoice_no: "ANL/2026/0311", vendor: "Annotate Labs", gstin: "29AAKCA5521K1ZQ", date: "2026-11-27", item: "Indic speech transcription (12,000 hrs)", qty: 12000, unit_price: 70, taxable: 840000, gst: 151200, total: 991200, msme: true }, source: "src-books" }],
      answer: { kind: "duplicate_invoice", clean: false, impact: 991200, decision: "ask" },
    },
  ],
  answers: {
    "YTA-2611-L2": { kind: "gpu_invoice", clean: true },
    "YTA-2611-L4": { kind: "gpu_invoice", clean: false, impact: 1860000, decision: "ask" },
    "SRV-INV-2610-031": { kind: "api_billing", clean: false, impact: 510000, decision: "ask" },
    "E2E-2611-07": { kind: "gpu_invoice", clean: false, impact: 39200, decision: "accept" },
    "ANL/2026/311": { kind: "itc_risk", clean: false, impact: 151200, decision: "ask" },
    "SRV-INV-2610-044": { kind: "api_billing", clean: true },
    "AWS-2611-p5": { kind: "gpu_invoice", clean: true },
    "SRV-INV-2610-052": { kind: "api_billing", clean: true },
  },
  history: [
    ...[12000, 18400, 26000, 31000, 9000, 44000, 47500, 22000, 15600, 38000].map((v, i) => ({ vendor: ["Yotta", "E2E", "AWS"][i % 3], kind: "gpu_invoice", variance: v, outcome: "accepted" as const, period: ["May", "Jun", "Jul", "Aug", "Sep", "Oct"][i % 6] + " 2026" })),
    ...[310000, 96000, 1240000, 72000, 540000].map((v, i) => ({ vendor: ["Yotta", "E2E", "Yotta", "AWS", "Yotta"][i], kind: "gpu_invoice", variance: v, outcome: "disputed" as const, period: ["Jun", "Jul", "Aug", "Sep", "Oct"][i] + " 2026" })),
  ],
  precedents: [],
  policies: [
    {
      key: "gpu_invoice:materiality", kind: "gpu_invoice", title: "GPU invoices: accept variances under ₹50,000",
      description: "In 6 months of payables, every GPU variance under ₹50,000 was accepted and every one above was disputed. Accept small variances without disputing.",
      params: { mode: "accept_below", value: 50000 }, status: "APPROVED", origin: "onboarding",
      evidence: [{ note: "10 variances ₹9K–₹47.5K accepted, 5 variances ₹72K–₹12.4L disputed (May–Oct 2026)" }],
    },
  ],
  interview: [
    { q: "In one line, what does Sarvam do and how does money come in?", a: "We build Indic foundation models and sell API access (Sarvam-M, Bulbul) to enterprises; some revenue is government projects." },
    { q: "Where does most of the money go?", a: "GPU rental — Yotta Shakti Cloud for pre-training, E2E for fine-tuning, AWS for inference. About ₹4.2 crore a month." },
    { q: "How do you know what actually ran?", a: "Our cluster controller logs instance lifecycles in Postgres and Slurm has job accounting." },
    { q: "Do providers ever bill for time after you shut a node down?", a: "Yes, Yotta has done it before and we only noticed by accident." },
    { q: "How is API usage billed?", a: "A nightly export from the API gateway goes into Tally and we invoice from there. Some customers have monthly commitments." },
    { q: "Who approves disputes and up to what amount?", a: "Our financial controller approves anything above ₹50K. The CFO signs off above ₹25 lakh." },
    { q: "Any GST or TDS pain?", a: "Our data-labelling vendors are small MSMEs and often file GSTR-1 late, so our input credit gets stuck." },
    { q: "Is any compute subsidised?", a: "Part of the Yotta capacity is under the IndiaAI Mission at 40% subsidy, which has its own claims." },
  ],
};

/* ===================================================================== AMUL */

const navliContract = {
  contract_id: "PROC-PRICE-2026-11",
  counterparty: "Village dairy societies",
  title: "Milk procurement price chart, Nov 2026",
  terms: { fat_rate: 800, snf_rate: 530 },
  clauses: [
    { id: "1", title: "Price basis", text: "Payment = kg fat × ₹800 + kg SNF × ₹530, at 1.03 kg per litre." },
    { id: "3", title: "Quality of record", text: "Fat and SNF are as tested at the chilling centre; society counter readings are indicative only." },
  ],
};
const patelContract = {
  contract_id: "TRN-2026-019",
  counterparty: "Patel Cold Chain Logistics",
  title: "Reefer transport contract — Patel Cold Chain",
  terms: { rate_per_km: 46, surcharge_allowed: false },
  clauses: [
    { id: "2", title: "Rate", text: "₹46 per loaded km for 9-tonne reefer trucks, as recorded by vehicle telematics." },
    { id: "5", title: "All-inclusive", text: "The rate includes refrigeration, fuel and tolls; no surcharges apply unless agreed in writing." },
  ],
};

export const AMUL: CompanySeed = {
  id: "amul",
  name: "Amul",
  tagline: "Dairy cooperative and FMCG brand, Anand",
  industry: "Dairy cooperative / FMCG",
  controller: "Rakesh",
  disclaimer: "Simulated demo. Not affiliated with Amul / GCMMF; every record is made up.",
  profile: {
    hq: "Anand, Gujarat",
    people: "Union + federation finance teams",
    summary: "Buys milk twice a day from thousands of village cooperative societies, processes it into packaged products, and sells through distributors with trade schemes, moving product on reefer trucks.",
    metricsTitle: "Payables this month",
    period: "Nov 2026 · day 28 of 30",
    metrics: [
      { label: "Milk procurement", value: 1840000000, budget: 1900000000 },
      { label: "Packaging", value: 212000000, budget: 240000000 },
      { label: "Cold-chain freight", value: 96000000, budget: 90000000 },
      { label: "Trade schemes", value: 74000000, budget: 80000000 },
    ],
    pnlBasis: "Management accounts from the ERP (simulated, one procurement-and-distribution unit). Nov is month-to-date, day 28 of 30.",
    pnl: [
      { month: "2026-06", revenue: 2480000000, cogs: 2196000000, opex: 214000000, lines: { milk_procurement: 1760000000, packaging: 228000000, cold_chain_freight: 88000000, trade_schemes: 120000000, plant_and_people: 214000000 } },
      { month: "2026-07", revenue: 2420000000, cogs: 2151000000, opex: 212000000, lines: { milk_procurement: 1725000000, packaging: 224000000, cold_chain_freight: 86000000, trade_schemes: 116000000, plant_and_people: 212000000 } },
      { month: "2026-08", revenue: 2510000000, cogs: 2214000000, opex: 216000000, lines: { milk_procurement: 1772000000, packaging: 230000000, cold_chain_freight: 90000000, trade_schemes: 122000000, plant_and_people: 216000000 } },
      { month: "2026-09", revenue: 2590000000, cogs: 2279000000, opex: 218000000, lines: { milk_procurement: 1818000000, packaging: 236000000, cold_chain_freight: 92000000, trade_schemes: 133000000, plant_and_people: 218000000 } },
      { month: "2026-10", revenue: 2710000000, cogs: 2367000000, opex: 221000000, lines: { milk_procurement: 1876000000, packaging: 244000000, cold_chain_freight: 97000000, trade_schemes: 150000000, plant_and_people: 221000000 } },
      { month: "2026-11", revenue: 2560000000, cogs: 2222000000, opex: 207000000, lines: { milk_procurement: 1840000000, packaging: 212000000, cold_chain_freight: 96000000, trade_schemes: 74000000, plant_and_people: 207000000 }, mtd: true },
    ],
    asks: ["Which distributors over-claim most?", "Is freight over budget?", "What's our working capital?", "How much milk did we buy this month?"],
  },
  sources: [
    { id: "src-sap", type: "postgres", name: "SAP S/4HANA replica", detail: "Postgres · POs, GRNs, invoices" },
    { id: "src-dms", type: "xlsx", name: "DMS secondary sales", detail: "Excel, distributor → retailer" },
    { id: "src-claims", type: "sheet", name: "Distributor claims", detail: "Google Sheet" },
    { id: "src-lab", type: "csv", name: "Chilling-centre lab", detail: "CSV, fat/SNF per society" },
    { id: "src-societies", type: "csv", name: "Society bills", detail: "CSV from society software" },
    { id: "src-gps", type: "csv", name: "Truck telematics", detail: "GPS trip logs" },
    { id: "src-gst", type: "sheet", name: "GSTR-2B (GST portal)", detail: "Monthly download" },
    { id: "src-contracts", type: "pdf", name: "Contracts & scheme circulars", detail: "PDF" },
  ],
  agents: [
    { archetype: "steward", reason: "Eight systems; society software, DMS and SAP all disagree" },
    { archetype: "procurement_auditor", name: "Milk Procurement Auditor", reason: "Milk is 80% of cost; society bills vs lab tests" },
    { archetype: "trade_scheme", reason: "Distributors self-report scheme claims" },
    { archetype: "logistics_auditor", name: "Cold-Chain Auditor", reason: "Freight is over budget; reefer surcharges creep in" },
    { archetype: "ap_matcher", reason: "Packaging suppliers bill before delivery is complete" },
    { archetype: "tax_compliance", name: "GST & TDS Desk", reason: "Small carton suppliers file GSTR-1 late" },
    { archetype: "liaison", name: "Partner Desk", reason: "Talks to societies, distributors and transporters" },
    { archetype: "controls_lead", reason: "Keeps the rulebook and learns from Rakesh's calls" },
  ],
  kg: {
    nodes: [
      { id: "co", type: "company", label: "Amul", detail: "Dairy cooperative, Anand" },
      { id: "d-proc", type: "department", label: "Procurement" },
      { id: "d-sales", type: "department", label: "Sales & distribution" },
      { id: "d-logi", type: "department", label: "Logistics" },
      { id: "d-fin", type: "department", label: "Finance" },
      { id: "r-controller", type: "role", label: "Finance Controller", detail: "Rakesh — approves > ₹25K" },
      { id: "r-asm", type: "role", label: "Area Sales Managers", detail: "Validate scheme claims" },
      { id: "p-milk", type: "process", label: "Milk procurement payments" },
      { id: "p-scheme", type: "process", label: "Trade scheme claims" },
      { id: "p-freight", type: "process", label: "Cold-chain freight" },
      { id: "p-ap", type: "process", label: "Packaging payables" },
      { id: "p-gst", type: "process", label: "GST input credit" },
      { id: "v-soc", type: "vendor", label: "Village dairy societies" },
      { id: "v-patel", type: "vendor", label: "Patel Cold Chain" },
      { id: "v-gpf", type: "vendor", label: "Gujarat Polyfilms" },
      { id: "v-cartons", type: "vendor", label: "Anand Cartons (MSME)" },
      { id: "c-dist", type: "customer", label: "Distributors (Surat, Vadodara…)" },
      { id: "s-sap", type: "system", label: "SAP S/4HANA" },
      { id: "s-dms", type: "system", label: "DMS" },
      { id: "s-lab", type: "system", label: "Chilling-centre lab" },
      { id: "s-gps", type: "system", label: "Telematics" },
      { id: "s-gst", type: "system", label: "GST portal" },
      { id: "pol-mat", type: "policy", label: "Materiality ₹25K" },
      { id: "pol-grace", type: "policy", label: "Mar 2026: 5% van-sales grace", detail: "Precedent from AM-0912" },
    ],
    edges: [
      ["co", "d-proc", "has"], ["co", "d-sales", "has"], ["co", "d-logi", "has"], ["co", "d-fin", "has"],
      ["d-fin", "r-controller", "staffed by"], ["d-sales", "r-asm", "staffed by"],
      ["d-proc", "p-milk", "runs"], ["d-sales", "p-scheme", "runs"], ["d-logi", "p-freight", "runs"], ["d-fin", "p-ap", "runs"], ["d-fin", "p-gst", "owns"],
      ["p-milk", "v-soc", "pays"], ["p-freight", "v-patel", "pays"], ["p-ap", "v-gpf", "pays"], ["p-gst", "v-cartons", "withholds"], ["p-scheme", "c-dist", "credits"],
      ["p-milk", "s-lab", "evidence"], ["p-scheme", "s-dms", "evidence"], ["p-freight", "s-gps", "evidence"], ["p-ap", "s-sap", "evidence"], ["p-gst", "s-gst", "evidence"],
      ["p-ap", "pol-mat", "governed by"], ["p-scheme", "pol-grace", "precedent"],
    ],
  },
  base: [
    { kind: "contract", ext_id: navliContract.contract_id, data: navliContract, source: "src-contracts" },
    { kind: "contract", ext_id: patelContract.contract_id, data: patelContract, source: "src-contracts" },
    { kind: "milk_quality", ext_id: "LAB-NAVLI-2611", data: { ref: "LAB-NAVLI-2611", society: "Navli Dudh Mandali", period: "Nov 2026 (1–15)", litres_received: 51200, avg_fat: 4.3, avg_snf: 8.6 }, source: "src-lab" },
    { kind: "milk_quality", ext_id: "LAB-BORIAVI-2611", data: { ref: "LAB-BORIAVI-2611", society: "Boriavi Dudh Mandali", period: "Nov 2026 (1–15)", litres_received: 38400, avg_fat: 4.5, avg_snf: 8.7 }, source: "src-lab" },
    { kind: "secondary_sales", ext_id: "DMS-SKD-IC07-2611", data: { ref: "DMS-SKD-IC07-2611", distributor: "Shree Krishna Distributors, Surat", scheme: "SCH-IC-07 Winter ice-cream push", period: "Nov 2026", cases_sold: 1650 }, source: "src-dms" },
    { kind: "secondary_sales", ext_id: "DMS-MA-IC07-2611", data: { ref: "DMS-MA-IC07-2611", distributor: "Maruti Agencies, Vadodara", scheme: "SCH-IC-07 Winter ice-cream push", period: "Nov 2026", cases_sold: 1100 }, source: "src-dms" },
    { kind: "secondary_sales", ext_id: "DMS-JD-BT03-2611", data: { ref: "DMS-JD-BT03-2611", distributor: "Jalaram Dairy Agency, Rajkot", scheme: "SCH-BT-03 Butter 500g", period: "Nov 2026", cases_sold: 940 }, source: "src-dms" },
    ...Array.from({ length: 58 }, (_, i) => ({ kind: "trip_log", ext_id: `TRIP-PCC-${4100 + i}`, data: { trip_id: `TRIP-PCC-${4100 + i}`, transporter: "Patel Cold Chain Logistics", period: "Nov 2026", km: i < 33 ? 300 : 290 }, source: "src-gps" })),
    { kind: "po", ext_id: "PO-45001872", data: { po_no: "PO-45001872", vendor: "Gujarat Polyfilms Pvt Ltd", item: "500 ml milk pouch film (printed)", qty: 200000, unit_price: 1.85 }, source: "src-sap" },
    { kind: "grn", ext_id: "GRN-50014421", data: { grn_no: "GRN-50014421", po_no: "PO-45001872", qty_received: 120000, date: "2026-11-09" }, source: "src-sap" },
    { kind: "grn", ext_id: "GRN-50014598", data: { grn_no: "GRN-50014598", po_no: "PO-45001872", qty_received: 68000, date: "2026-11-19" }, source: "src-sap" },
    { kind: "po", ext_id: "PO-45001790", data: { po_no: "PO-45001790", vendor: "Gujarat Polyfilms Pvt Ltd", item: "1 L pouch film", qty: 150000, unit_price: 2.4 }, source: "src-sap" },
    { kind: "grn", ext_id: "GRN-50013980", data: { grn_no: "GRN-50013980", po_no: "PO-45001790", qty_received: 150000, date: "2026-10-28" }, source: "src-sap" },
    { kind: "purchase_invoice", ext_id: "GPF-01187", data: { __history: true, invoice_no: "GPF-01187", vendor: "Gujarat Polyfilms Pvt Ltd", gstin: "24AABCG7781M1Z2", po_no: "PO-45001790", date: "2026-10-30", item: "1 L pouch film", qty: 150000, unit_price: 2.4, taxable: 360000, gst: 64800, total: 424800 }, source: "src-sap" },
    { kind: "gstr2b", ext_id: "2B-GPF-01187", data: { ref: "2B-GPF-01187", invoice_no: "GPF-01187", gstin: "24AABCG7781M1Z2", taxable: 360000, gst: 64800 } , source: "src-gst" },
    { kind: "gstr2b", ext_id: "2B-GPF-1203", data: { ref: "2B-GPF-1203", invoice_no: "GPF-1203", gstin: "24AABCG7781M1Z2", taxable: 384000, gst: 69120 }, source: "src-gst" },
  ],
  feed: [
    [{ kind: "milk_bill", ext_id: "SOC-BORIAVI-2611A", data: { bill_no: "SOC-BORIAVI-2611A", society: "Boriavi Dudh Mandali", period: "Nov 2026 (1–15)", litres: 38400, fat: 4.5, snf: 8.7, amount: 3247615, contract_id: "PROC-PRICE-2026-11" }, source: "src-societies" }],
    [{ kind: "scheme_claim", ext_id: "CLM-SKD-2611-07", data: { claim_no: "CLM-SKD-2611-07", distributor: "Shree Krishna Distributors, Surat", scheme: "SCH-IC-07 Winter ice-cream push", period: "Nov 2026", cases_claimed: 2400, rate_per_case: 85, amount: 204000 }, source: "src-claims" }],
    [{ kind: "freight_invoice", ext_id: "PCC/26/1189", data: { invoice_no: "PCC/26/1189", transporter: "Patel Cold Chain Logistics", period: "Nov 2026", trips: 62, km: 18400, rate_per_km: 48, surcharge: 65000, amount: 948200, contract_id: "TRN-2026-019" }, source: "src-sap" }],
    [{ kind: "purchase_invoice", ext_id: "GPF-1203", data: { invoice_no: "GPF-1203", vendor: "Gujarat Polyfilms Pvt Ltd", gstin: "24AABCG7781M1Z2", po_no: "PO-45001872", date: "2026-11-21", item: "500 ml milk pouch film (printed)", qty: 200000, unit_price: 1.92, taxable: 384000, gst: 69120, total: 453120 }, source: "src-sap" }],
    [{ kind: "purchase_invoice", ext_id: "GPF/1187", data: { invoice_no: "GPF/1187", vendor: "Gujarat Polyfilms Pvt Ltd", gstin: "24AABCG7781M1Z2", po_no: "PO-45001790", date: "2026-11-24", item: "1 L pouch film", qty: 150000, unit_price: 2.4, taxable: 360000, gst: 64800, total: 424800 }, source: "src-sap" }],
    [{ kind: "milk_bill", ext_id: "SOC-NAVLI-2611A", data: { bill_no: "SOC-NAVLI-2611A", society: "Navli Dudh Mandali", period: "Nov 2026 (1–15)", litres: 52000, fat: 4.6, snf: 8.7, amount: 4440660, contract_id: "PROC-PRICE-2026-11" }, source: "src-societies" }],
    [{ kind: "purchase_invoice", ext_id: "AC/2611/0442", data: { invoice_no: "AC/2611/0442", vendor: "Anand Cartons Pvt Ltd", gstin: "24AAFCA3349Q1ZK", date: "2026-11-14", item: "Corrugated cartons, ice-cream 4L", qty: 60000, unit_price: 20, taxable: 1200000, gst: 216000, total: 1416000, msme: true }, source: "src-sap" }],
    [{ kind: "scheme_claim", ext_id: "CLM-JD-2611-03", data: { claim_no: "CLM-JD-2611-03", distributor: "Jalaram Dairy Agency, Rajkot", scheme: "SCH-BT-03 Butter 500g", period: "Nov 2026", cases_claimed: 920, rate_per_case: 60, amount: 55200 }, source: "src-claims" }],
  ],
  scenarios: [
    {
      id: "amul-maruti",
      title: "Maruti Agencies claims 1,180 cases (DMS shows 1,100)",
      description: "A small over-claim. Once the grace rule is approved, this settles on its own.",
      records: [{ kind: "scheme_claim", ext_id: "CLM-MA-2611-07", data: { claim_no: "CLM-MA-2611-07", distributor: "Maruti Agencies, Vadodara", scheme: "SCH-IC-07 Winter ice-cream push", period: "Nov 2026", cases_claimed: 1180, rate_per_case: 85, amount: 100300 }, source: "src-claims" }],
      answer: { kind: "scheme_claim", clean: false, decision: "auto" },
    },
  ],
  answers: {
    "SOC-BORIAVI-2611A": { kind: "milk_bill", clean: true },
    "CLM-SKD-2611-07": { kind: "scheme_claim", clean: false, impact: 63750, decision: "ask" },
    "PCC/26/1189": { kind: "freight", clean: false, impact: 159300, decision: "ask" },
    "GPF-1203": { kind: "three_way", clean: false, impact: 36200, decision: "ask" },
    "GPF/1187": { kind: "duplicate_invoice", clean: false, impact: 424800, decision: "ask" },
    "SOC-NAVLI-2611A": { kind: "milk_bill", clean: false, decision: "ask" },
    "AC/2611/0442": { kind: "itc_risk", clean: false, impact: 216000, decision: "ask" },
    "CLM-JD-2611-03": { kind: "scheme_claim", clean: true },
  },
  history: [
    ...[4200, 8800, 12500, 19000, 21000, 6400, 24500, 15800].map((v, i) => ({ vendor: ["Gujarat Polyfilms", "Anand Cartons", "Patel Cold Chain"][i % 3], kind: "three_way", variance: v, outcome: "accepted" as const, period: ["May", "Jun", "Jul", "Aug", "Sep", "Oct"][i % 6] + " 2026" })),
    ...[48000, 130000, 62000, 91000].map((v, i) => ({ vendor: ["Gujarat Polyfilms", "Patel Cold Chain", "Anand Cartons", "Gujarat Polyfilms"][i], kind: "three_way", variance: v, outcome: "disputed" as const, period: ["Jun", "Jul", "Sep", "Oct"][i] + " 2026" })),
  ],
  precedents: [
    { id: "AM-0912", kind: "scheme_claim", title: "Shree Krishna Distributors · SCH-IC-03 Summer push", note: "Give them 5% grace — DMS doesn't capture van sales on rural routes", data: { type: "grace_pct", value: 5 }, period: "Mar 2026" },
  ],
  policies: [
    {
      key: "*:materiality", kind: "three_way", title: "Packaging payables: accept variances under ₹25,000",
      description: "In 6 months, every packaging variance under ₹25,000 was paid as billed; larger ones were disputed.",
      params: { mode: "accept_below", value: 25000 }, status: "APPROVED", origin: "onboarding",
      evidence: [{ note: "8 variances ₹4.2K–₹24.5K accepted, 4 variances ₹48K–₹1.3L disputed (May–Oct 2026)" }],
    },
  ],
  interview: [
    { q: "In one line, how does Amul make and spend money?", a: "We buy milk from village cooperative societies twice a day, process it, and sell through distributors across India." },
    { q: "What is the biggest cost and how is it priced?", a: "Milk procurement — about 80% of cost — paid on fat and SNF tested at the chilling centre." },
    { q: "Where do numbers disagree most often?", a: "Society bills vs our lab tests, distributor scheme claims vs DMS sales, and freight bills vs GPS." },
    { q: "How do distributors get scheme money?", a: "They submit claims on a Google Sheet; area sales managers check them, often weeks late." },
    { q: "Any known leakages?", a: "Transporters add reefer surcharges that aren't in contracts. Packaging suppliers bill the full PO before delivery." },
    { q: "Who approves what?", a: "Rakesh in finance approves anything above ₹25,000. ASMs confirm scheme claims." },
    { q: "Any GST trouble?", a: "Small carton suppliers file GSTR-1 late, so our credit gets stuck in GSTR-2B." },
    { q: "Has finance made judgement calls we should know about?", a: "In March we gave Shree Krishna 5% grace on a scheme claim because the DMS misses van sales." },
  ],
};

export const COMPANIES = [SARVAM, AMUL];
export const companySeed = (id: string) => COMPANIES.find((c) => c.id === id);
