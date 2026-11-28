// boa's live app; the landing page links into its demos and onboarding.
export const APP_URL = "https://boa-lake.vercel.app";
export const DEMO_URL = `${APP_URL}/c/sarvam`;
export const ONBOARD_URL = `${APP_URL}/onboard`;

export type Tool = { name: string; does: string };

export type Agent = {
  id: string;
  name: string;
  job: string;
  tools: Tool[];
};

// The seats agents can hire themselves into.
export const AGENTS: Agent[] = [
  {
    id: "boa.data",
    name: "Data Steward",
    job: "Pulls in your files, sheets and databases, and keeps every source in sync.",
    tools: [
      { name: "read_files", does: "Reads records in whatever shape they're in" },
      { name: "sync_sources", does: "Keeps every data source up to date" },
      { name: "map_company", does: "Adds vendors, approvals and processes to the graph" },
    ],
  },
  {
    id: "boa.compute",
    name: "Compute Auditor",
    job: "Checks GPU bills against cluster logs, so you never pay past shutdown.",
    tools: [
      { name: "read_invoice", does: "Pulls each line off a provider invoice" },
      { name: "read_cluster_logs", does: "Sees which nodes actually ran, and when" },
    ],
  },
  {
    id: "boa.revenue",
    name: "Revenue Assurance",
    job: "Finds usage you delivered but never billed.",
    tools: [
      { name: "read_usage", does: "Reads API and product usage" },
      { name: "match_billing", does: "Lines usage up against what was invoiced" },
    ],
  },
  {
    id: "boa.contract",
    name: "Contract Analyst",
    job: "Reads the contract and works out what is actually owed.",
    tools: [
      { name: "read_contract", does: "Finds the clauses that apply to a charge" },
      { name: "cite_clause", does: "Attaches the exact clause to every finding" },
      { name: "calc_owed", does: "Does the money math, in code" },
    ],
  },
  {
    id: "boa.gst",
    name: "GST & TDS Desk",
    job: "Checks supplier filings before you claim input credit or deduct tax.",
    tools: [
      { name: "check_gst_portal", does: "Checks supplier filings every morning" },
      { name: "calc_tds", does: "Works out what to deduct, and when" },
    ],
  },
  {
    id: "boa.payables",
    name: "Payables Matcher",
    job: "Matches bills to orders and receipts, and stops double payments.",
    tools: [
      { name: "three_way_match", does: "Order, receipt and bill have to agree" },
      { name: "find_duplicates", does: "Catches the same bill sent twice" },
    ],
  },
  {
    id: "boa.procurement",
    name: "Procurement Auditor",
    job: "Checks supplier bills against what was measured on arrival.",
    tools: [
      { name: "read_lab_results", does: "Reads quality tests, like milk fat and SNF" },
      { name: "check_rates", does: "Prices what arrived, not what was billed" },
    ],
  },
  {
    id: "boa.trade",
    name: "Trade Scheme Analyst",
    job: "Checks distributor scheme claims against actual sales.",
    tools: [
      { name: "read_dms_sales", does: "Reads distributor sales from the DMS" },
      { name: "check_scheme", does: "Applies the scheme's own terms" },
    ],
  },
  {
    id: "boa.logistics",
    name: "Logistics Auditor",
    job: "Checks freight bills against the GPS trips that actually ran.",
    tools: [
      { name: "read_gps_trips", does: "Reads trips from fleet telematics" },
      { name: "check_freight", does: "Checks rates, detention and trip counts" },
    ],
  },
];

export const AGENT_NAMES: Record<string, string> = {
  ...Object.fromEntries(AGENTS.map((a) => [a.id, a.name])),
  "boa.liaison": "Vendor Liaison",
  "boa.controls": "Controls Lead",
  you: "You",
};

export const LINES: Record<string, string[]> = {
  "boa.data": ["9 sources, all synced!", "is this sheet final-final?", "mapping the company..."],
  "boa.compute": ["that node was off!", "billed past shutdown?", "beep boop, cluster logs"],
  "boa.revenue": ["unbilled usage spotted!", "every token counts", "invoice it, please"],
  "boa.contract": ["clause 9.3 says no", "reading the fine print", "it's in the contract!"],
  "boa.gst": ["supplier filed late!", "input credit at risk", "GST portal, again"],
  "boa.payables": ["same bill, twice?!", "three-way match!", "₹4.2L saved :)"],
  "boa.procurement": ["the lab says 4.1% fat", "weighed it myself", "fresh milk, fair price"],
  "boa.trade": ["750 cases don't add up", "show me the sales", "scheme terms, please"],
  "boa.logistics": ["that truck never left!", "GPS doesn't lie", "6 ghost trips!"],
  you: ["hi team!", "nice day for audits", "who wants chai?"],
};
