/* eslint-disable @typescript-eslint/no-explicit-any */
import { all, j } from "./db";
import { financePack } from "./sim/finance";

export type PnlMonth = { month: string; revenue: number; cogs: number; opex: number; lines?: Record<string, number>; mtd?: boolean };

/**
 * Monthly P&L with every derived number computed here (gross, net, margin,
 * month-on-month change), so the model only explains numbers, never invents them.
 * Demo companies carry management accounts in their profile; onboarded companies
 * get a cash view from their records (money in vs money out per period).
 */
export async function books(companyId: string, profile: any) {
  const pack = financePack(companyId);
  if (pack) {
    // demo companies: the full simulated books (net profit is after depreciation, interest and tax)
    const months = pack.rows.map((r, i) => {
      const prev = pack.rows[i - 1];
      return {
        month: r.month, revenue: r.rev, cogs: r.cogsT, opex: r.opexT, mtd: r.mtd, grossProfit: r.grossProfit, netProfit: r.net,
        netMarginPct: Math.round((r.net / r.rev) * 1000) / 10,
        momNetChange: prev ? r.net - prev.net : null,
        momNetChangePct: prev && prev.net ? Math.round(((r.net - prev.net) / Math.abs(prev.net)) * 1000) / 10 : null,
        momRevenueChangePct: prev ? Math.round(((r.rev - prev.rev) / prev.rev) * 1000) / 10 : null,
      };
    });
    return { basis: pack.basis, currency: "INR", months, formatted: [] as any[] };
  }
  let months: PnlMonth[] = profile?.pnl ?? [];
  let basis = profile?.pnlBasis ?? "Management accounts";
  if (!months.length) {
    const rows = await all<{ kind: string; data: string }>("SELECT kind, data FROM records WHERE company_id = ?", companyId);
    const IN = new Set(["customer_invoice"]);
    const OUT: Record<string, string> = { gpu_invoice_line: "amount", purchase_invoice: "total", freight_invoice: "amount", milk_bill: "amount", scheme_claim: "amount" };
    const by = new Map<string, PnlMonth>();
    for (const r of rows) {
      const d = j<any>(r.data, {});
      if (d.__history) continue;
      const m = String(d.period ?? d.date ?? "").slice(0, 7) || "unknown";
      const row = by.get(m) ?? { month: m, revenue: 0, cogs: 0, opex: 0, lines: {} };
      if (IN.has(r.kind)) row.revenue += Number(d.amount) || 0;
      else if (OUT[r.kind]) {
        const v = Number(d[OUT[r.kind]]) || 0;
        row.cogs += v;
        row.lines![r.kind] = (row.lines![r.kind] ?? 0) + v;
      } else continue;
      by.set(m, row);
    }
    months = [...by.values()].sort((a, b) => a.month.localeCompare(b.month));
    basis = "Derived from connected records (invoices in vs bills out); not a full P&L — payroll and overheads aren't in the data";
  }
  const out = months.map((m, i) => {
    const gross = m.revenue - m.cogs;
    const net = gross - m.opex;
    const prev = months[i - 1];
    const prevNet = prev ? prev.revenue - prev.cogs - prev.opex : null;
    return {
      ...m,
      grossProfit: gross,
      netProfit: net,
      netMarginPct: m.revenue ? Math.round((net / m.revenue) * 1000) / 10 : null,
      momNetChange: prevNet == null ? null : net - prevNet,
      momNetChangePct: prevNet ? Math.round(((net - prevNet) / Math.abs(prevNet)) * 1000) / 10 : null,
      momRevenueChangePct: prev?.revenue ? Math.round(((m.revenue - prev.revenue) / prev.revenue) * 1000) / 10 : null,
    };
  });
  // pre-formatted labels so the model quotes, never re-scales, the amounts
  const f = (n: number | null) => {
    if (n == null) return null;
    const a = Math.abs(n);
    const sign = n < 0 ? "−" : "";
    return a >= 1e7 ? `${sign}₹${(a / 1e7).toFixed(2)} crore` : a >= 1e5 ? `${sign}₹${(a / 1e5).toFixed(2)} lakh` : `${sign}₹${Math.round(a).toLocaleString("en-IN")}`;
  };
  const say = out.map((m) => ({
    month: m.month + (m.mtd ? " (month to date)" : ""),
    revenue: f(m.revenue),
    costOfRevenue: f(m.cogs),
    operatingExpenses: f(m.opex),
    grossProfit: f(m.grossProfit),
    netProfit: f(m.netProfit),
    netMargin: m.netMarginPct == null ? null : `${m.netMarginPct}%`,
    netProfitChangeVsPrevMonth: m.momNetChange == null ? null : `${m.momNetChange >= 0 ? "+" : ""}${f(m.momNetChange)} (${m.momNetChangePct! >= 0 ? "+" : ""}${m.momNetChangePct}%)`,
    revenueChangeVsPrevMonth: m.momRevenueChangePct == null ? null : `${m.momRevenueChangePct >= 0 ? "+" : ""}${m.momRevenueChangePct}%`,
  }));
  return { basis, currency: "INR", months: out, formatted: say };
}
