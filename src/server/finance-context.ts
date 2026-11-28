/* eslint-disable @typescript-eslint/no-explicit-any */
import { financePack, type FinancePack } from "./sim/finance";

/**
 * Turns a company's books into a compact, pre-formatted brief for the Ask box.
 * Every amount is formatted here (crore/lakh), so the model quotes numbers and
 * never does arithmetic or rescales. Sections are picked by what the question is about.
 */

export function money(n: number | null | undefined) {
  if (n == null || Number.isNaN(n)) return "n/a";
  const a = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  if (a >= 1e7) return `${sign}₹${(a / 1e7).toFixed(2)} crore`;
  if (a >= 1e5) return `${sign}₹${(a / 1e5).toFixed(2)} lakh`;
  return `${sign}₹${Math.round(a).toLocaleString("en-IN")}`;
}
const pct = (x: number | null | undefined) => (x == null ? "n/a" : `${x}%`);
const change = (a: number, b: number) => (b ? `${a - b >= 0 ? "+" : "−"}${money(Math.abs(a - b))} (${a - b >= 0 ? "+" : ""}${(((a - b) / Math.abs(b)) * 100).toFixed(1)}%)` : "n/a");
const label = (m: string, mtd?: boolean) => {
  const [y, mo] = m.split("-");
  return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(mo) - 1]} ${y}${mtd ? " (month to date)" : ""}`;
};

const TOPICS: Record<string, RegExp> = {
  pnl: /profit|loss|p&l|pnl|revenue|sales|income|margin|ebitda|earning|mom|month.on.month|yoy|growth|cost|expense|spend|cogs|opex|salar|payroll|compute|gpu|milk|packaging|freight|marketing|rent|legal|depreciation|interest|tax|segment|product|channel|mix|trend|best month|worst month/i,
  balance: /balance sheet|asset|liabilit|equity|net worth|cash|bank|debt|borrow|loan|capital|reserve|retained|fixed asset|inventory|stock|working capital|current ratio|leverage|solvency|liquidity/i,
  cashflow: /cash ?flow|burn|runway|free cash|operating cash|capex|investing|financing|raise|funding|how long|survive|liquidity/i,
  receivables: /receivabl|debtor|owe[sd]? us|collect|overdue|ageing|aging|dso|outstanding|customer|client|who pays|bad debt|doubtful/i,
  payables: /payabl|creditor|we owe|vendor|supplier|dpo|pay(ing)? (our|the)|dues|bills? (due|pending)/i,
  budget: /budget|plan|variance|over ?spend|under ?spend|target|forecast vs|vs plan|actual/i,
  tax: /gst|tds|tax|itc|input credit|output tax|compliance|filing|advance tax/i,
  people: /headcount|employee|staff|people|hiring|team size|per employee|salary/i,
  units: /unit|token|customer count|price per|per litre|litre|liter|fat|farmer|societ|gpu hour|h100|api customer|volume|procure/i,
  forecast: /forecast|next (month|quarter)|projection|project|expect|outlook|predict|december|january|february/i,
  kpi: /kpi|ratio|metric|health|how (are|is) we doing|summary|overview|snapshot|dso|dpo|dio|cycle|cover/i,
};

export function financeBrief(companyId: string, question: string) {
  const p = financePack(companyId);
  if (!p) return null;
  const want = new Set(Object.entries(TOPICS).filter(([, re]) => re.test(question)).map(([k]) => k));
  if (!want.size) ["pnl", "kpi", "cashflow"].forEach((k) => want.add(k));
  want.add("summary");
  const out: Record<string, unknown> = { basis: p.basis, note: "All amounts below are already computed; quote them exactly." };
  const rows = p.rows;
  const last = rows[rows.length - 1];
  const prev = rows[rows.length - 2];

  const py = PRIOR[companyId];
  if (py) {
    out.priorYear = {
      sameMonthLastYear: `${py.nov25.label}: revenue ${money(py.nov25.revenue)}, EBITDA ${money(py.nov25.ebitda)} (${pct(round1((py.nov25.ebitda / py.nov25.revenue) * 100))}), net profit ${money(py.nov25.net)}`,
      yearOnYear: `Nov 2026 (month to date) vs Nov 2025: revenue ${change(last.rev, py.nov25.revenue)}, EBITDA ${change(last.ebitda, py.nov25.ebitda)}, net profit ${change(last.net, py.nov25.net)}`,
      lastFinancialYear: `FY 2025-26 (Apr 2025–Mar 2026, full year): revenue ${money(py.fy.revenue)}, gross profit ${money(py.fy.gross)}, EBITDA ${money(py.fy.ebitda)} (${pct(round1((py.fy.ebitda / py.fy.revenue) * 100))} margin), net profit ${money(py.fy.net)}`,
      marginComparison: `EBITDA margin: ${prev.month === "2026-10" ? "Oct 2026" : label(prev.month)} ${pct(round1((prev.ebitda / prev.rev) * 100))}, Nov 2026 (month to date) ${pct(round1((last.ebitda / last.rev) * 100))}, Nov 2025 ${pct(round1((py.nov25.ebitda / py.nov25.revenue) * 100))}, FY 2025-26 ${pct(round1((py.fy.ebitda / py.fy.revenue) * 100))}, FY 2026-27 to date ${pct(round1((p.ytd.ebitda / p.ytd.revenue) * 100))}. Net margin: Nov 2026 ${pct(round1((last.net / last.rev) * 100))}, Nov 2025 ${pct(round1((py.nov25.net / py.nov25.revenue) * 100))}, FY 2025-26 ${pct(round1((py.fy.net / py.fy.revenue) * 100))}.`,
      sameEightMonthsLastYear: `Apr–Nov 2025: revenue ${money(py.ytd.revenue)}, EBITDA ${money(py.ytd.ebitda)}, net profit ${money(py.ytd.net)}; this year Apr–Nov 2026: revenue ${money(p.ytd.revenue)} (${change(p.ytd.revenue, py.ytd.revenue)}), EBITDA ${money(p.ytd.ebitda)}, net profit ${money(p.ytd.net)}`,
    };
  }

  out.summary = {
    latestMonth: label(last.month, last.mtd),
    revenue: money(last.rev),
    netProfit: money(last.net),
    ebitda: money(last.ebitda),
    cashInBank: money(last.balance.cash),
    vsPreviousMonth: { revenue: change(last.rev, prev.rev), netProfit: change(last.net, prev.net), ebitda: change(last.ebitda, prev.ebitda) },
    financialYearToDate: `FY 2026-27 (${label(p.ytd.months[0])} to ${label(p.ytd.months[p.ytd.months.length - 1])}): revenue ${money(p.ytd.revenue)}, gross profit ${money(p.ytd.grossProfit)}, EBITDA ${money(p.ytd.ebitda)}, net profit ${money(p.ytd.net)}, operating cash flow ${money(p.ytd.cashFromOperations)}, capex ${money(p.ytd.capex)}`,
  };

  if (want.has("pnl")) {
    out.monthlyPnl = rows.map((r) => `${label(r.month, r.mtd)}: revenue ${money(r.rev)}; cost of revenue ${money(r.cogsT)}; gross profit ${money(r.grossProfit)} (${pct(round1((r.grossProfit / r.rev) * 100))}); operating expenses ${money(r.opexT)}; EBITDA ${money(r.ebitda)}; depreciation ${money(r.depreciation)}; interest ${money(r.interest)}; other income ${money(r.otherIncome)}; tax ${money(r.tax)}; net profit ${money(r.net)} (${pct(round1((r.net / r.rev) * 100))})`);
    out.lineItemsLast3Months = rows.slice(-3).map((r) => ({
      month: label(r.month, r.mtd),
      revenueBySegment: fmt(r.revenue),
      costOfRevenue: fmt(r.cogs),
      operatingExpenses: fmt(r.opex),
    }));
    out.lineItemsFytd = lineTotals(p);
    if (p.channelMix) out.revenueByChannelShare = Object.fromEntries(Object.entries(p.channelMix).map(([k, v]) => [k, `${Math.round(v * 100)}%`]));
    out.bestAndWorst = bestWorst(p);
    out.revenueMixShareByMonth = rows.map((r) => `${label(r.month, r.mtd)}: ${Object.entries(r.revenue).map(([k, v]) => `${k} ${((v / r.rev) * 100).toFixed(1)}%`).join(", ")}`);
    out.marginTrend = trend(rows.map((r) => ({ m: label(r.month, r.mtd), v: round1((r.grossProfit / r.rev) * 100) })), "Gross margin");
    out.netProfitTrend = trend(rows.map((r) => ({ m: label(r.month, r.mtd), v: r.net })), "Net profit", true);
    out.taxNote = p.taxNote;
  }
  if (want.has("balance")) {
    out.balanceSheet = rows.slice(-3).map((r) => ({
      monthEnd: label(r.month, r.mtd),
      cash: money(r.balance.cash),
      receivables: money(r.balance.receivables),
      inventory: money(r.balance.inventory),
      fixedAssetsNet: money(r.balance.fixedAssets),
      depositsAndPrepaid: money(r.balance.deposits),
      totalAssets: money(r.balance.assets),
      payables: money(r.balance.payables),
      accruedExpenses: money(r.balance.accrued),
      gstPayable: money(r.balance.gstPayable),
      tdsPayable: money(r.balance.tdsPayable),
      incomeTaxPayable: money(r.balance.taxPayable),
      borrowings: money(r.balance.borrowings),
      totalLiabilities: money(r.balance.liabilities),
      shareCapitalOrMembersFunds: money(r.balance.shareCapital),
      retainedEarnings: money(r.balance.retained),
      totalEquity: money(r.balance.equity),
    }));
    out.cashByMonth = rows.map((r) => `${label(r.month, r.mtd)}: ${money(r.balance.cash)}`);
  }
  if (want.has("cashflow")) {
    out.cashFlow = rows.map((r) => `${label(r.month, r.mtd)}: operating ${money(r.cashFlow.operating)}, investing (capex) ${money(r.cashFlow.investing)}, financing ${money(r.cashFlow.financing)}${r.cashFlow.equityRaised ? ` (equity raised ${money(r.cashFlow.equityRaised)})` : ""}, net change ${money(r.cashFlow.net)}, closing cash ${money(r.balance.cash)}`);
    const k = p.kpis.latest;
    out.burnAndRunway = k.runwayMonths != null && p.id === "sarvam"
      ? `Average free cash flow over the last 3 months: ${money(k.avgMonthlyCashFlow3m)} a month. At that rate cash of ${money(last.balance.cash)} lasts about ${k.runwayMonths} months.`
      : `Average free cash flow over the last 3 months: ${money(k.avgMonthlyCashFlow3m)} a month; cash in bank ${money(last.balance.cash)}.${p.id === "amul" ? " The unit is profitable and funds itself from operations plus a working-capital loan, so runway is not a concern." : ""}`;
  }
  if (want.has("receivables")) {
    out.receivablesAgeing = { asOf: label(last.month, last.mtd), total: money(last.balance.receivables), buckets: fmt(p.arBuckets) };
    out.receivablesByCustomer = p.ar.map((c) => ({ customer: c.name, outstanding: money(c.outstanding), "0–30 days": money(c["0–30 days"]), "31–60 days": money(c["31–60 days"]), "61–90 days": money(c["61–90 days"]), "over 90 days": money(c["over 90 days"]), note: c.note }));
    out.revenueByCustomerLast12Months = p.customers12.map((c) => `${c.name}: ${money(c.revenue12m)}`);
    out.dsoDays = p.kpis.latest.dsoDays;
  }
  if (want.has("payables")) {
    out.payablesAgeing = { asOf: label(last.month, last.mtd), total: money(last.balance.payables), buckets: fmt(p.apBuckets) };
    out.payablesByVendor = p.ap.map((v) => ({ vendor: v.name, outstanding: money(v.outstanding), "0–30 days": money(v["0–30 days"]), "31–60 days": money(v["31–60 days"]), "61–90 days": money(v["61–90 days"]), "over 90 days": money(v["over 90 days"]), note: v.note }));
    out.dpoDays = p.kpis.latest.dpoDays;
  }
  if (want.has("budget")) {
    out.budgetVsActualFytd = p.budget.map((b) => `${b.line}: actual ${money(b.actual)} vs budget ${money(b.budget)}, ${b.variance >= 0 ? "over" : "under"} by ${money(Math.abs(b.variance))} (${b.variancePct > 0 ? "+" : ""}${b.variancePct}%)${b.line === "revenue" ? (b.variance < 0 ? ", behind plan" : ", ahead of plan") : ""}`);
  }
  if (want.has("tax")) {
    out.gstByMonth = rows.map((r) => `${label(r.month, r.mtd)}: GST collected ${money(r.gst.output)}, input credit ${money(r.gst.input)}, net GST payable ${money(r.gst.net)}`);
    out.tdsByMonth = rows.map((r) => `${label(r.month, r.mtd)}: TDS withheld ${money(r.tds)}`);
    out.taxFytd = `FY 2026-27 to date: net GST ${money(p.ytd.gstNet)}, TDS ${money(p.ytd.tds)}. ${p.taxNote}`;
    out.incomeTaxPayableNow = money(last.balance.taxPayable);
  }
  if (want.has("people")) {
    out.headcount = rows.slice(-6).map((r) => ({ month: label(r.month, r.mtd), ...r.headcount, total: Object.values(r.headcount).reduce((a, b) => a + b, 0) }));
    out.revenuePerEmployeeMonthly = money(p.kpis.lastFullMonth.revenuePerEmployee);
  }
  if (want.has("units")) out.unitEconomics = rows.slice(-4).map((r) => ({ month: label(r.month, r.mtd), ...r.units }));
  if (want.has("forecast")) out.forecastNext3Months = p.forecast.map((f) => `${label(f.month)}: revenue ${money(f.revenue)}, cost of revenue ${money(f.cogs)}, operating expenses ${money(f.opex)}, EBITDA ${money(f.ebitda)} (trend-based estimate)`);
  if (want.has("kpi") || want.has("summary") || want.has("balance") || want.has("receivables") || want.has("payables")) {
    const k = p.kpis.lastFullMonth;
    out.kpisLastFullMonth = {
      month: label(prev.month),
      grossMargin: pct(k.grossMarginPct),
      ebitdaMargin: pct(k.ebitdaMarginPct),
      netMargin: pct(k.netMarginPct),
      daysSalesOutstanding: k.dsoDays,
      daysPayablesOutstanding: k.dpoDays,
      daysInventory: k.dioDays,
      cashConversionCycleDays: k.dsoDays + k.dioDays - k.dpoDays,
      workingCapital: money(k.workingCapital),
      currentRatio: k.currentRatio,
      debtToEquity: k.debtToEquity,
      interestCover: k.interestCover ?? "no debt",
      annualRunRateRevenue: money(k.annualRunRate),
    };
  }
  return out;
}

const round1 = (x: number) => Math.round(x * 10) / 10;

/** Prior-year comparatives (simulated), for year-on-year questions. */
const PRIOR: Record<string, { nov25: { label: string; revenue: number; ebitda: number; net: number }; fy: { revenue: number; gross: number; ebitda: number; net: number }; ytd: { revenue: number; ebitda: number; net: number } }> = {
  sarvam: {
    nov25: { label: "Nov 2025", revenue: 48e6, ebitda: -32e6, net: -29.5e6 },
    fy: { revenue: 512e6, gross: 186e6, ebitda: -358e6, net: -325e6 },
    ytd: { revenue: 273e6, ebitda: -245e6, net: -224e6 },
  },
  amul: {
    nov25: { label: "Nov 2025", revenue: 2480e6, ebitda: 92e6, net: 21e6 },
    fy: { revenue: 29650e6, gross: 3380e6, ebitda: 1081e6, net: 195e6 },
    ytd: { revenue: 19480e6, ebitda: 772e6, net: 148e6 },
  },
};

/** A one-line trend description with every month that went the other way. */
function trend(xs: { m: string; v: number }[], name: string, isMoney = false) {
  const show = (v: number) => (isMoney ? money(v) : `${v}%`);
  const dips = xs.slice(1).filter((x, i) => x.v < xs[i].v).map((x) => x.m);
  const first = xs[0], last = xs[xs.length - 1];
  return `${name} went from ${show(first.v)} in ${first.m} to ${show(last.v)} in ${last.m}${dips.length ? `; it fell month-on-month in ${dips.join(", ")}` : ", rising every month"}.`;
}
const fmt = (m: Record<string, number>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, money(v)]));

function lineTotals(p: FinancePack) {
  const ytd = p.rows.filter((r) => p.ytd.months.includes(r.month));
  const add = (acc: Record<string, number>, m: Record<string, number>) => {
    for (const [k, v] of Object.entries(m)) acc[k] = (acc[k] ?? 0) + v;
    return acc;
  };
  return {
    period: "FY 2026-27 to date (Apr–Nov 2026)",
    revenueBySegment: fmt(ytd.reduce((a, r) => add(a, r.revenue), {} as Record<string, number>)),
    costOfRevenue: fmt(ytd.reduce((a, r) => add(a, r.cogs), {} as Record<string, number>)),
    operatingExpenses: fmt(ytd.reduce((a, r) => add(a, r.opex), {} as Record<string, number>)),
  };
}

function bestWorst(p: FinancePack) {
  const full = p.rows.filter((r) => !r.mtd);
  const by = (f: (r: any) => number) => [...full].sort((a, b) => f(b) - f(a));
  const rev = by((r) => r.rev);
  const net = by((r) => r.net);
  return {
    highestRevenueMonth: `${label(rev[0].month)} (${money(rev[0].rev)})`,
    lowestRevenueMonth: `${label(rev[rev.length - 1].month)} (${money(rev[rev.length - 1].rev)})`,
    bestNetProfitMonth: `${label(net[0].month)} (${money(net[0].net)})`,
    worstNetProfitMonth: `${label(net[net.length - 1].month)} (${money(net[net.length - 1].net)})`,
    revenueGrowthDecToOct: change(p.rows[10].rev, p.rows[0].rev),
  };
}
