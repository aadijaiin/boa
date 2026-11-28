/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Twelve months of simulated books for each demo company, generated from a few
 * drivers so every statement ties out: P&L lines, balance sheet, cash flow,
 * receivable and payable ageing, customers and vendors, budget vs actual,
 * headcount, GST/TDS and unit economics. Jun–Nov revenue/cost totals match the
 * management accounts already shown elsewhere. All figures are made up.
 */

export const MONTHS = ["2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"];
const MTD = 11; // Nov 2026 is month-to-date (day 28 of 30)
const FY_START = 4; // Indian financial year: April → March; FY 2026-27 YTD = Apr–Nov

type Mix = Record<string, number>;
type Party = { name: string; share: number; ageing: [number, number, number, number]; note?: string };

type Spec = {
  id: string;
  basis: string;
  revenue: number[];
  revenueMix: (i: number) => Mix;
  channelMix?: Mix;
  cogs: number[];
  cogsMix: (i: number) => Mix;
  opex: number[];
  opexMix: Mix;
  peopleLines: string[];
  depreciation: (i: number) => number;
  capex: (i: number) => number;
  borrowings: number;
  borrowRate: number;
  cashYield: number;
  taxRate: number;
  taxNote: string;
  equityRaise?: Record<number, number>;
  open: { cash: number; fixedAssets: number; deposits: number; shareCapital: number };
  days: { dso: number; dpo: number; dio: number };
  accruedPeoplePct: number;
  gstOut: (mix: Mix) => number; // GST collected on a month's revenue mix
  gstIn: (cogs: Mix, opex: Mix) => number; // GST paid on purchases
  tdsRate: (cogs: Mix, opex: Mix) => number; // TDS withheld in the month
  customers: Party[];
  vendors: Party[];
  budget: Record<string, number>; // budget = actual × factor (factor > 1 → actual came in under budget)
  headcount: (i: number) => Record<string, number>;
  units: (i: number, m: MonthCalc) => Record<string, string | number>;
  growth: number; // monthly trend used for the 3-month forecast
};

type MonthCalc = { month: string; revenue: Mix; cogs: Mix; opex: Mix; rev: number; cogsT: number; opexT: number };

/** Split a total by shares into whole rupees that sum exactly to the total. */
function split(total: number, mix: Mix): Mix {
  const keys = Object.keys(mix);
  const sum = keys.reduce((a, k) => a + mix[k], 0);
  const out: Mix = {};
  let used = 0;
  keys.forEach((k, i) => {
    const v = i === keys.length - 1 ? total - used : Math.round((total * mix[k]) / sum);
    out[k] = v;
    used += v;
  });
  return out;
}
const tot = (m: Mix) => Object.values(m).reduce((a, b) => a + b, 0);

/* ------------------------------------------------------------------ Sarvam (AI lab) */

const SARVAM: Spec = {
  id: "sarvam",
  basis: "Management accounts from Tally (simulated). Nov 2026 is month-to-date (day 28 of 30). Financial year runs April–March.",
  revenue: [52e6, 56e6, 61e6, 70e6, 66e6, 76e6, 84e6, 92e6, 101e6, 109e6, 121e6, 118e6],
  revenueMix: (i) => ({ "Enterprise API": 0.56 + i * 0.004, "Government & IndiaAI programmes": 0.27 - i * 0.003, "Speech & voice products": 0.17 - i * 0.001 }),
  channelMix: { "Direct enterprise sales": 0.62, "Government tenders": 0.25, "Self-serve API (card)": 0.13 },
  cogs: [31e6, 32.5e6, 34e6, 36e6, 36.5e6, 38e6, 39.5e6, 40.8e6, 41.9e6, 43.6e6, 44.2e6, 42.1e6],
  cogsMix: () => ({ "Pre-training compute (Yotta)": 29.4, "Fine-tuning compute (E2E)": 6.1, "Inference hosting (AWS)": 3.9, "Speech model compute": 2.7 }),
  opex: [52e6, 53.5e6, 55e6, 58e6, 57e6, 59.5e6, 61e6, 62.5e6, 63e6, 64.8e6, 66e6, 61.5e6],
  opexMix: {
    "Salaries · research & engineering": 0.555,
    "Salaries · sales & solutions": 0.12,
    "Salaries · finance, HR & admin": 0.073,
    "Data labelling & annotation": 0.08,
    "Office rent & facilities": 0.04,
    "Software & tools": 0.03,
    "Legal & professional fees": 0.03,
    "Marketing & events": 0.045,
    "Travel": 0.017,
    "Other admin": 0.01,
  },
  peopleLines: ["Salaries · research & engineering", "Salaries · sales & solutions", "Salaries · finance, HR & admin"],
  depreciation: (i) => 2.1e6 + i * 0.06e6,
  capex: (i) => (i === 3 ? 42e6 : i === 9 ? 36e6 : 3.5e6), // servers & office fit-out in Mar and Sep
  borrowings: 0,
  borrowRate: 0,
  cashYield: 0.068,
  taxRate: 0,
  taxNote: "No income tax provision: carried-forward losses from earlier years cover this year's profit.",
  equityRaise: { 4: 450e6 }, // Apr 2026 extension round (simulated)
  open: { cash: 0.95e9, fixedAssets: 0.31e9, deposits: 0.25e9, shareCapital: 2.4e9 },
  days: { dso: 52, dpo: 38, dio: 0 },
  accruedPeoplePct: 0.5,
  gstOut: (m) => 0.18 * tot(m),
  gstIn: (c, o) => 0.18 * (tot(c) + (o["Data labelling & annotation"] ?? 0) + (o["Office rent & facilities"] ?? 0) + (o["Software & tools"] ?? 0) + (o["Legal & professional fees"] ?? 0) + (o["Marketing & events"] ?? 0)),
  tdsRate: (c, o) => 0.1 * ((o["Salaries · research & engineering"] ?? 0) + (o["Salaries · sales & solutions"] ?? 0) + (o["Salaries · finance, HR & admin"] ?? 0)) + 0.02 * tot(c) + 0.1 * ((o["Data labelling & annotation"] ?? 0) + (o["Legal & professional fees"] ?? 0)),
  customers: [
    { name: "Meridian Bank", share: 0.22, ageing: [0.55, 0.3, 0.1, 0.05], note: "API supplementary invoice of ₹5.1 lakh pending" },
    { name: "State e-Governance Mission", share: 0.16, ageing: [0.35, 0.3, 0.2, 0.15], note: "government payments run slow" },
    { name: "Nimbus Telecom", share: 0.14, ageing: [0.7, 0.25, 0.05, 0] },
    { name: "Swasthya Health", share: 0.11, ageing: [0.65, 0.25, 0.1, 0] },
    { name: "Kaveri General Insurance", share: 0.08, ageing: [0.6, 0.3, 0.1, 0] },
    { name: "Bharat Freight Network", share: 0.06, ageing: [0.4, 0.3, 0.2, 0.1] },
    { name: "Long tail (about 290 self-serve API customers)", share: 0.23, ageing: [0.85, 0.12, 0.03, 0] },
  ],
  vendors: [
    { name: "Yotta Data Services (pre-training compute)", share: 0.5, ageing: [0.6, 0.3, 0.1, 0], note: "₹18.6 lakh disputed" },
    { name: "E2E Networks (fine-tuning compute)", share: 0.11, ageing: [0.8, 0.2, 0, 0] },
    { name: "Amazon Web Services (inference)", share: 0.07, ageing: [1, 0, 0, 0] },
    { name: "Annotate Labs (data labelling)", share: 0.1, ageing: [0.5, 0.35, 0.15, 0], note: "GST credit of ₹1.51 lakh on hold" },
    { name: "Koramangala office landlord", share: 0.05, ageing: [1, 0, 0, 0] },
    { name: "Software vendors (about 40)", share: 0.06, ageing: [0.9, 0.1, 0, 0] },
    { name: "Law firms & auditors", share: 0.05, ageing: [0.6, 0.3, 0.1, 0] },
    { name: "Event & marketing agencies", share: 0.06, ageing: [0.7, 0.3, 0, 0] },
  ],
  budget: {
    revenue: 1.05,
    "Pre-training compute (Yotta)": 1.04,
    "Fine-tuning compute (E2E)": 0.96,
    "Inference hosting (AWS)": 1.08,
    "Speech model compute": 1.0,
    "Salaries · research & engineering": 1.03,
    "Salaries · sales & solutions": 0.97,
    "Salaries · finance, HR & admin": 1.0,
    "Data labelling & annotation": 0.88,
    "Office rent & facilities": 1.0,
    "Software & tools": 0.92,
    "Legal & professional fees": 0.8,
    "Marketing & events": 0.85,
    Travel: 1.1,
    "Other admin": 1.0,
  },
  headcount: (i) => ({ "Research & engineering": 118 + i * 2, "Sales & solutions": 28 + Math.floor(i / 1.2), "Finance, HR & admin": 19 + Math.floor(i / 3) }),
  units: (i, m) => {
    const api = m.revenue["Enterprise API"];
    const tokensB = api / 85 / 1000; // ₹85 per million tokens blended → billions
    const inference = m.cogs["Inference hosting (AWS)"];
    return {
      "Tokens served": `${tokensB.toFixed(0)} billion`,
      "Blended API price": "₹85 per million tokens",
      "Inference cost per million tokens": `₹${(inference / (tokensB * 1000)).toFixed(2)}`,
      "Paying API customers": 180 + i * 11,
      "Enterprise contracts": 14 + Math.floor(i / 2),
      "GPU hours billed": `${Math.round(tot(m.cogs) / 15500).toLocaleString("en-IN")} H100-hours`,
    };
  },
  growth: 1.06,
};

/* ------------------------------------------------------------------ Amul (dairy unit) */

const season = (i: number) => [0.07, 0.07, 0.08, 0.11, 0.17, 0.18, 0.15, 0.11, 0.1, 0.09, 0.08, 0.07][i];
const AMUL: Spec = {
  id: "amul",
  basis: "Management accounts from the ERP (simulated; one procurement-and-distribution unit, not the whole federation). Nov 2026 is month-to-date (day 28 of 30). Financial year runs April–March.",
  revenue: [2620e6, 2580e6, 2450e6, 2520e6, 2610e6, 2700e6, 2480e6, 2420e6, 2510e6, 2590e6, 2710e6, 2560e6],
  revenueMix: (i) => {
    const ice = season(i);
    return { "Milk & curd": 0.53 - (ice - 0.1) * 0.6, "Butter & ghee": 0.2, "Ice cream": ice, "Cheese & paneer": 0.09, "Chocolate, beverages & others": 0.08 - (ice - 0.1) * 0.4 };
  },
  channelMix: { "Distributors (general trade)": 0.68, "Modern trade chains": 0.13, "Quick commerce & e-commerce": 0.07, "Institutional & exports": 0.12 },
  cogs: [2318e6, 2283e6, 2168e6, 2230e6, 2310e6, 2390e6, 2196e6, 2151e6, 2214e6, 2279e6, 2367e6, 2222e6],
  cogsMix: (i) => {
    const rows: Mix[] = [
      { "Milk procurement from societies": 1842, "Packaging": 236, "Cold-chain freight": 92, "Trade schemes to distributors": 148 },
      { "Milk procurement from societies": 1815, "Packaging": 232, "Cold-chain freight": 90, "Trade schemes to distributors": 146 },
      { "Milk procurement from societies": 1722, "Packaging": 222, "Cold-chain freight": 86, "Trade schemes to distributors": 138 },
      { "Milk procurement from societies": 1768, "Packaging": 229, "Cold-chain freight": 89, "Trade schemes to distributors": 144 },
      { "Milk procurement from societies": 1820, "Packaging": 240, "Cold-chain freight": 95, "Trade schemes to distributors": 155 },
      { "Milk procurement from societies": 1878, "Packaging": 248, "Cold-chain freight": 101, "Trade schemes to distributors": 163 },
      { "Milk procurement from societies": 1760, "Packaging": 228, "Cold-chain freight": 88, "Trade schemes to distributors": 120 },
      { "Milk procurement from societies": 1725, "Packaging": 224, "Cold-chain freight": 86, "Trade schemes to distributors": 116 },
      { "Milk procurement from societies": 1772, "Packaging": 230, "Cold-chain freight": 90, "Trade schemes to distributors": 122 },
      { "Milk procurement from societies": 1818, "Packaging": 236, "Cold-chain freight": 92, "Trade schemes to distributors": 133 },
      { "Milk procurement from societies": 1876, "Packaging": 244, "Cold-chain freight": 97, "Trade schemes to distributors": 150 },
      { "Milk procurement from societies": 1840, "Packaging": 212, "Cold-chain freight": 96, "Trade schemes to distributors": 74 },
    ];
    return rows[i];
  },
  opex: [221e6, 218e6, 209e6, 214e6, 222e6, 229e6, 214e6, 212e6, 216e6, 218e6, 221e6, 207e6],
  opexMix: { "Plant wages & staff": 0.45, "Power & fuel": 0.25, "Repairs & maintenance": 0.1, "Brand marketing": 0.12, "Admin & IT": 0.08 },
  peopleLines: ["Plant wages & staff"],
  depreciation: () => 45e6,
  capex: (i) => (i === 5 ? 180e6 : i === 10 ? 95e6 : 22e6), // new ice-cream line in May, cold rooms in Oct
  borrowings: 3.5e9,
  borrowRate: 0.085,
  cashYield: 0.055,
  taxRate: 0.2517,
  taxNote: "Income tax provided at 25.17% of profit before tax (simulated).",
  open: { cash: 1.72e9, fixedAssets: 9.8e9, deposits: 0.42e9, shareCapital: 2.6e9 },
  days: { dso: 9, dpo: 11, dio: 24 },
  accruedPeoplePct: 0.4,
  gstOut: (m) => 0 * m["Milk & curd"] + 0.12 * m["Butter & ghee"] + 0.18 * m["Ice cream"] + 0.12 * m["Cheese & paneer"] + 0.18 * m["Chocolate, beverages & others"],
  gstIn: (c, o) => 0.18 * c["Packaging"] + 0.05 * c["Cold-chain freight"] + 0.18 * ((o["Repairs & maintenance"] ?? 0) + (o["Brand marketing"] ?? 0) + (o["Admin & IT"] ?? 0)),
  tdsRate: (c, o) => 0.06 * (o["Plant wages & staff"] ?? 0) + 0.02 * (c["Packaging"] + c["Cold-chain freight"]) + 0.001 * c["Milk procurement from societies"],
  customers: [
    { name: "Shree Krishna Distributors, Surat", share: 0.09, ageing: [0.7, 0.2, 0.1, 0], note: "scheme claim over-stated by 750 cases" },
    { name: "Maruti Agencies, Vadodara", share: 0.08, ageing: [0.9, 0.1, 0, 0] },
    { name: "Jalaram Dairy Agency, Rajkot", share: 0.07, ageing: [0.85, 0.15, 0, 0] },
    { name: "Modern trade chains (5 accounts)", share: 0.24, ageing: [0.55, 0.35, 0.1, 0], note: "45-day credit terms" },
    { name: "Quick commerce platforms (3 accounts)", share: 0.12, ageing: [0.7, 0.3, 0, 0] },
    { name: "Institutional: hotels, defence canteens, exports", share: 0.2, ageing: [0.45, 0.3, 0.15, 0.1] },
    { name: "Other distributors (about 400)", share: 0.2, ageing: [0.92, 0.08, 0, 0] },
  ],
  vendors: [
    { name: "Village dairy societies (about 1,200)", share: 0.72, ageing: [1, 0, 0, 0], note: "paid every 10 days" },
    { name: "Gujarat Polyfilms Pvt Ltd (packaging)", share: 0.07, ageing: [0.6, 0.3, 0.1, 0], note: "duplicate invoice of ₹4.25 lakh blocked" },
    { name: "Anand Cartons Pvt Ltd (packaging)", share: 0.03, ageing: [0.8, 0.2, 0, 0] },
    { name: "Patel Cold Chain Logistics (freight)", share: 0.04, ageing: [0.5, 0.4, 0.1, 0], note: "₹1.59 lakh freight over-charge disputed" },
    { name: "State power utility", share: 0.05, ageing: [1, 0, 0, 0] },
    { name: "Maintenance contractors", share: 0.03, ageing: [0.7, 0.3, 0, 0] },
    { name: "Media & marketing agencies", share: 0.06, ageing: [0.6, 0.4, 0, 0] },
  ],
  budget: {
    revenue: 1.02,
    "Milk procurement from societies": 1.01,
    Packaging: 1.06,
    "Cold-chain freight": 0.94,
    "Trade schemes to distributors": 1.03,
    "Plant wages & staff": 1.0,
    "Power & fuel": 0.93,
    "Repairs & maintenance": 1.1,
    "Brand marketing": 1.05,
    "Admin & IT": 1.0,
  },
  headcount: (i) => ({ "Plant & operations": 1240 + (i >= 5 ? 60 : 0), "Procurement & quality": 310, "Sales & distribution": 240 + Math.floor(i / 2), "Finance & admin": 85 }),
  units: (i, m) => {
    const milk = m.cogs["Milk procurement from societies"];
    const price = [46.2, 46.4, 46.8, 47.1, 47.6, 48.0, 48.3, 48.1, 47.8, 47.5, 47.3, 47.0][i];
    const litres = milk / price;
    const days = i === MTD ? 28 : 30;
    return {
      "Milk procured": `${(litres / 1e5).toFixed(1)} lakh litres (${(litres / days / 1e5).toFixed(2)} lakh litres a day)`,
      "Average price paid to farmers": `₹${price.toFixed(2)} per litre`,
      "Average fat": `${(6.3 + Math.sin(i / 2) * 0.2).toFixed(1)}%`,
      "Village societies supplying": 1180 + (i % 4) * 7,
      "Distributors active": 405 + Math.floor(i / 2),
      "Sales per litre procured": `₹${(m.rev / litres).toFixed(2)}`,
    };
  },
  growth: 1.01,
};

const SPECS: Record<string, Spec> = { sarvam: SARVAM, amul: AMUL };

/* ------------------------------------------------------------------ engine */

export type FinancePack = ReturnType<typeof build>;
const cache = new Map<string, FinancePack>();

export function financePack(companyId: string): FinancePack | null {
  const spec = SPECS[companyId];
  if (!spec) return null;
  if (!cache.has(companyId)) cache.set(companyId, build(spec));
  return cache.get(companyId)!;
}

function build(s: Spec) {
  const months = MONTHS.map((month, i) => {
    const revenue = split(s.revenue[i], s.revenueMix(i));
    const cogs = split(s.cogs[i], s.cogsMix(i));
    const opex = split(s.opex[i], s.opexMix);
    return { month, revenue, cogs, opex, rev: s.revenue[i], cogsT: s.cogs[i], opexT: s.opex[i] } as MonthCalc;
  });

  // balance sheet + cash flow, month by month
  const wc = (m: MonthCalc) => {
    const people = s.peopleLines.reduce((a, k) => a + (m.opex[k] ?? 0), 0);
    const nonPeople = m.opexT - people;
    return {
      receivables: Math.round((m.rev * s.days.dso) / 30),
      inventory: Math.round((m.cogsT * s.days.dio) / 30),
      payables: Math.round(((m.cogsT + nonPeople) * s.days.dpo) / 30),
      accrued: Math.round(people * s.accruedPeoplePct),
      gstPayable: Math.round(s.gstOut(m.revenue) - s.gstIn(m.cogs, m.opex)),
      tdsPayable: Math.round(s.tdsRate(m.cogs, m.opex)),
    };
  };
  const first = wc(months[0]);
  const scale = (o: ReturnType<typeof wc>, f: number) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * f)])) as ReturnType<typeof wc>;
  let prev = {
    cash: s.open.cash,
    ...scale(first, 0.97),
    fixedAssets: s.open.fixedAssets,
    deposits: s.open.deposits,
    taxPayable: 0,
    borrowings: s.borrowings,
    shareCapital: s.open.shareCapital,
    retained: 0,
  };
  // opening retained earnings is whatever makes the opening balance sheet balance
  const assets0 = prev.cash + prev.receivables + prev.inventory + prev.fixedAssets + prev.deposits;
  const liab0 = prev.payables + prev.accrued + prev.gstPayable + prev.tdsPayable + prev.taxPayable + prev.borrowings;
  prev.retained = assets0 - liab0 - prev.shareCapital;

  const rows = months.map((m, i) => {
    const grossProfit = m.rev - m.cogsT;
    const ebitda = grossProfit - m.opexT;
    const depreciation = Math.round(s.depreciation(i));
    const interest = Math.round((s.borrowings * s.borrowRate) / 12);
    const otherIncome = Math.round((prev.cash * s.cashYield) / 12);
    const pbt = ebitda - depreciation - interest + otherIncome;
    const tax = Math.round(Math.max(0, pbt) * s.taxRate);
    const net = pbt - tax;

    const w = wc(m);
    const capex = Math.round(s.capex(i));
    const raise = s.equityRaise?.[i] ?? 0;
    const quarterEnd = ["2025-12", "2026-03", "2026-06", "2026-09"].includes(m.month);
    const taxPaid = quarterEnd ? prev.taxPayable + tax : 0; // advance tax paid each quarter
    const taxPayable = prev.taxPayable + tax - taxPaid;

    const operating = net + depreciation - (w.receivables - prev.receivables) - (w.inventory - prev.inventory) + (w.payables - prev.payables) + (w.accrued - prev.accrued) + (w.gstPayable - prev.gstPayable) + (w.tdsPayable - prev.tdsPayable) + (taxPayable - prev.taxPayable);
    const investing = -capex;
    const financing = raise;
    const cash = prev.cash + operating + investing + financing;
    const fixedAssets = prev.fixedAssets + capex - depreciation;
    const bs = { cash, ...w, fixedAssets, deposits: prev.deposits, taxPayable, borrowings: prev.borrowings, shareCapital: prev.shareCapital + raise, retained: prev.retained + net };
    const assets = bs.cash + bs.receivables + bs.inventory + bs.fixedAssets + bs.deposits;
    const liabilities = bs.payables + bs.accrued + bs.gstPayable + bs.tdsPayable + bs.taxPayable + bs.borrowings;
    const equity = bs.shareCapital + bs.retained;
    if (Math.abs(assets - liabilities - equity) > 2) throw new Error(`books don't balance for ${s.id} ${m.month}`);
    prev = bs;
    return {
      ...m,
      mtd: i === MTD,
      grossProfit,
      ebitda,
      depreciation,
      interest,
      otherIncome,
      pbt,
      tax,
      net,
      cashFlow: { operating, investing, financing, net: operating + investing + financing, capex, equityRaised: raise, taxPaid },
      balance: { ...bs, assets, liabilities, equity },
      gst: { output: Math.round(s.gstOut(m.revenue)), input: Math.round(s.gstIn(m.cogs, m.opex)), net: w.gstPayable },
      tds: w.tdsPayable,
      headcount: s.headcount(i),
      units: s.units(i, m),
    };
  });

  const last = rows[MTD];
  const lastFull = rows[MTD - 1];
  const ytd = rows.filter((r) => Number(r.month.slice(5)) >= FY_START && r.month >= "2026-04");
  const sumBy = (f: (r: (typeof rows)[number]) => number, rs = ytd) => rs.reduce((a, r) => a + f(r), 0);

  // budget vs actual, FY 2026-27 year to date
  const lineActual = (key: string) => (key === "revenue" ? sumBy((r) => r.rev) : sumBy((r) => r.cogs[key] ?? r.opex[key] ?? 0));
  const budget = Object.entries(s.budget).map(([line, factor]) => {
    const actual = lineActual(line);
    const plan = Math.round(actual * factor);
    return { line, actual, budget: plan, variance: actual - plan, variancePct: Math.round(((actual - plan) / plan) * 1000) / 10 };
  });

  // receivables / payables ageing at the latest month-end
  const age = (total: number, parties: Party[]) =>
    parties.map((p) => {
      const amt = Math.round(total * p.share);
      const [a, b, c, d] = p.ageing.map((x) => Math.round(amt * x));
      return { name: p.name, outstanding: amt, "0–30 days": a, "31–60 days": b, "61–90 days": c, "over 90 days": d, note: p.note };
    });
  const ar = age(last.balance.receivables, s.customers);
  const ap = age(last.balance.payables, s.vendors);
  const bucket = (xs: any[]) => ({ "0–30 days": sumOf(xs, "0–30 days"), "31–60 days": sumOf(xs, "31–60 days"), "61–90 days": sumOf(xs, "61–90 days"), "over 90 days": sumOf(xs, "over 90 days") });

  // revenue by customer over the last 12 months
  const rev12 = sumBy((r) => r.rev, rows);
  const customers12 = s.customers.map((c) => ({ name: c.name, revenue12m: Math.round(rev12 * c.share) }));

  // KPIs on the latest full month and the MTD month
  const kpi = (r: (typeof rows)[number], i: number) => {
    const burn = r.cashFlow.operating + r.cashFlow.investing;
    const avgBurn = rows.slice(Math.max(0, i - 2), i + 1).reduce((a, x) => a + (x.cashFlow.operating + x.cashFlow.investing), 0) / Math.min(3, i + 1);
    return {
      grossMarginPct: pct(r.grossProfit, r.rev),
      ebitdaMarginPct: pct(r.ebitda, r.rev),
      netMarginPct: pct(r.net, r.rev),
      dsoDays: Math.round((r.balance.receivables / r.rev) * 30),
      dpoDays: Math.round((r.balance.payables / (r.cogsT + r.opexT)) * 30),
      dioDays: r.cogsT ? Math.round((r.balance.inventory / r.cogsT) * 30) : 0,
      workingCapital: r.balance.receivables + r.balance.inventory - r.balance.payables - r.balance.accrued - r.balance.gstPayable - r.balance.tdsPayable,
      currentRatio: Math.round(((r.balance.cash + r.balance.receivables + r.balance.inventory) / (r.balance.payables + r.balance.accrued + r.balance.gstPayable + r.balance.tdsPayable + r.balance.taxPayable)) * 100) / 100,
      debtToEquity: Math.round((r.balance.borrowings / r.balance.equity) * 100) / 100,
      interestCover: r.interest ? Math.round((r.ebitda / r.interest) * 10) / 10 : null,
      freeCashFlow: burn,
      runwayMonths: avgBurn < 0 ? Math.round(r.balance.cash / -avgBurn) : null, // null = generating cash, no runway limit
      avgMonthlyCashFlow3m: Math.round(avgBurn),
      revenuePerEmployee: Math.round(r.rev / Object.values(r.headcount).reduce((a, b) => a + b, 0)),
      annualRunRate: r.rev * 12,
    };
  };

  // 3-month forecast from the last full month's trend
  const forecast = ["2026-12", "2027-01", "2027-02"].map((month, k) => {
    const g = Math.pow(s.growth, k + 1);
    const rev = Math.round(lastFull.rev * g);
    const cogs = Math.round(lastFull.cogsT * Math.pow(s.growth * 0.99, k + 1));
    const opex = Math.round(lastFull.opexT * Math.pow(1.012, k + 1));
    return { month, revenue: rev, cogs, opex, ebitda: rev - cogs - opex };
  });

  return { id: s.id, basis: s.basis, taxNote: s.taxNote, channelMix: s.channelMix, rows, ytd: { months: ytd.map((r) => r.month), revenue: sumBy((r) => r.rev), grossProfit: sumBy((r) => r.grossProfit), ebitda: sumBy((r) => r.ebitda), net: sumBy((r) => r.net), cashFromOperations: sumBy((r) => r.cashFlow.operating), capex: sumBy((r) => r.cashFlow.capex), gstNet: sumBy((r) => r.gst.net), tds: sumBy((r) => r.tds) }, budget, ar, arBuckets: bucket(ar), ap, apBuckets: bucket(ap), customers12, kpis: { latest: kpi(last, MTD), lastFullMonth: kpi(lastFull, MTD - 1) }, forecast };
}

const sumOf = (xs: any[], k: string) => xs.reduce((a, x) => a + (x[k] ?? 0), 0);
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : null);
