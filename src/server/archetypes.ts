/**
 * The library of agent roles the team former picks from. Each role has a fixed
 * tool set; the gateway checks every write against it. No role can approve.
 */
export type Tool =
  | "read_records"
  | "record_finding"
  | "propose_action"
  | "request_approval"
  | "send_message"
  | "post_ledger"
  | "hold_payment"
  | "propose_policy"
  | "map_source"
  | "approve"; // humans only — never granted to an agent

export type Archetype = {
  id: string;
  name: string;
  role: string;
  icon: string; // lucide icon name
  color: string;
  tools: Tool[];
  handles: string[]; // work item kinds where this role does the core check
  keywords: string[]; // used by the deterministic team former
};

export const ARCHETYPES: Archetype[] = [
  { id: "steward", name: "Data Steward", role: "Pulls every source for a case and says which one to trust", icon: "Database", color: "#5B6CF0", tools: ["read_records", "record_finding", "map_source"], handles: [], keywords: [] },
  { id: "compute_auditor", name: "Compute Auditor", role: "Checks GPU hours billed against what actually ran", icon: "Cpu", color: "#0E9384", tools: ["read_records", "record_finding", "propose_action"], handles: ["gpu_invoice"], keywords: ["gpu", "compute", "cloud", "training", "inference", "model", "ai", "lab", "h100"] },
  { id: "revenue_assurance", name: "Revenue Assurance", role: "Matches API usage metered to what customers were invoiced", icon: "Gauge", color: "#7A5AF8", tools: ["read_records", "record_finding", "propose_action"], handles: ["api_billing"], keywords: ["api", "usage", "subscription", "saas", "tokens", "metered", "customers"] },
  { id: "contract_analyst", name: "Contract Analyst", role: "Reads the contract and works out what is actually owed", icon: "ScrollText", color: "#B54708", tools: ["read_records", "record_finding", "propose_action"], handles: [], keywords: ["contract", "msa", "agreement", "sla", "terms"] },
  { id: "tax_compliance", name: "GST & TDS Desk", role: "Protects input tax credit and gets TDS right", icon: "Landmark", color: "#C11574", tools: ["read_records", "record_finding", "propose_action", "hold_payment"], handles: ["itc_risk"], keywords: ["gst", "tds", "tax", "itc", "gstr", "compliance"] },
  { id: "ap_matcher", name: "Payables Matcher", role: "Three-way matches purchase orders, receipts and invoices", icon: "ListChecks", color: "#175CD3", tools: ["read_records", "record_finding", "propose_action", "hold_payment"], handles: ["three_way", "duplicate_invoice"], keywords: ["purchase", "po", "supplier", "vendor", "procurement", "invoice", "payables", "grn", "packaging"] },
  { id: "procurement_auditor", name: "Procurement Auditor", role: "Checks supplier bills against quantity and quality received", icon: "Milk", color: "#0086C9", tools: ["read_records", "record_finding", "propose_action"], handles: ["milk_bill"], keywords: ["milk", "farmers", "society", "raw material", "procurement", "dairy", "quality", "fat"] },
  { id: "trade_scheme", name: "Trade Scheme Analyst", role: "Verifies distributor scheme claims against real sales", icon: "BadgePercent", color: "#DD2590", tools: ["read_records", "record_finding", "propose_action"], handles: ["scheme_claim"], keywords: ["distributor", "dealer", "scheme", "trade", "retail", "fmcg", "channel", "discount"] },
  { id: "logistics_auditor", name: "Logistics Auditor", role: "Matches freight bills against trip logs and rate cards", icon: "Truck", color: "#4E5BA6", tools: ["read_records", "record_finding", "propose_action"], handles: ["freight"], keywords: ["freight", "logistics", "transport", "cold chain", "trucks", "delivery", "shipping"] },
  { id: "credit_controller", name: "Credit Controller", role: "Tracks what customers and distributors owe and their limits", icon: "Wallet", color: "#039855", tools: ["read_records", "record_finding", "post_ledger", "send_message"], handles: [], keywords: ["credit", "receivables", "collections", "dues", "limit"] },
  { id: "liaison", name: "Vendor Liaison", role: "Writes to vendors and customers, chases replies, closes cases", icon: "Mail", color: "#DC6803", tools: ["read_records", "send_message", "post_ledger"], handles: [], keywords: ["vendor", "email", "dispute", "communication"] },
  { id: "controls_lead", name: "Controls Lead", role: "Applies the rulebook and turns your corrections into rules", icon: "ShieldCheck", color: "#344054", tools: ["read_records", "request_approval", "propose_policy", "propose_action"], handles: [], keywords: [] },
];

export const archetype = (id: string) => ARCHETYPES.find((a) => a.id === id);

/** Which roles each kind of case passes through, in order. */
export const PIPELINES: Record<string, string[]> = {
  gpu_invoice: ["steward", "compute_auditor", "contract_analyst", "controls_lead", "liaison"],
  api_billing: ["steward", "revenue_assurance", "contract_analyst", "controls_lead", "liaison"],
  itc_risk: ["steward", "tax_compliance", "controls_lead", "liaison"],
  scheme_claim: ["steward", "trade_scheme", "controls_lead", "credit_controller"],
  milk_bill: ["steward", "procurement_auditor", "controls_lead", "liaison"],
  freight: ["steward", "logistics_auditor", "contract_analyst", "controls_lead", "liaison"],
  three_way: ["steward", "ap_matcher", "controls_lead", "liaison"],
  duplicate_invoice: ["steward", "ap_matcher", "controls_lead", "liaison"],
};

export const KIND_LABEL: Record<string, string> = {
  gpu_invoice: "GPU invoice",
  api_billing: "API billing",
  itc_risk: "GST input credit",
  scheme_claim: "Scheme claim",
  milk_bill: "Milk procurement bill",
  freight: "Freight bill",
  three_way: "3-way match",
  duplicate_invoice: "Duplicate invoice",
};
