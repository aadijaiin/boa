import { all, get, j, now, run } from "@/server/db";
import { handle } from "@/server/http";
import { chat } from "@/server/llm";
import { snapshot, workItemDetail } from "@/server/queries";
import { inr } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const POST = handle<{ id: string }>(async (req, { id }) => {
  const { question, workItemId } = (await req.json()) as { question: string; workItemId?: string };
  const snap = snapshot(id)!;
  const scope = workItemId ? `wi:${workItemId}` : "ask";
  run("INSERT INTO messages (company_id, scope, role, author, content, created_at) VALUES (?,?,?,?,?,?)", id, scope, "user", snap.company.controller, question, now());

  let context: any;
  let author = "Controls Lead";
  if (workItemId) {
    const d = workItemDetail(id, workItemId)!;
    const lastAgent = [...d.steps].reverse().find((s: any) => s.agent_name);
    author = lastAgent?.agent_name ?? author;
    context = { case: d.title, kind: d.kindLabel, status: d.status, finding: d.state.finding, decision: d.state.decision, steps: d.steps.map((s: any) => ({ by: s.agent_name ?? "You", title: s.title, summary: s.summary })) };
  } else {
    context = {
      company: snap.company.name,
      profile: snap.company.profile.summary,
      openCases: snap.workItems.filter((w) => w.status !== "DONE").map((w) => ({ id: w.id, title: w.title, kind: w.kindLabel, status: w.status, atStake: w.impact, headline: w.headline })),
      doneCases: snap.workItems.filter((w) => w.status === "DONE").map((w) => ({ id: w.id, title: w.title, resolution: w.resolution, impact: w.impact, headline: w.headline })),
      rules: snap.policies.map((p) => ({ id: p.id, title: p.title, status: p.status })),
      budgets: snap.company.profile.metrics,
    };
  }
  const history = all<any>("SELECT role, content FROM messages WHERE company_id = ? AND scope = ? ORDER BY id DESC LIMIT 6", id, scope).reverse();
  const answer = await chat(
    [
      { role: "system", content: `You are ${author}, an autonomous finance agent at ${snap.company.name}. Answer the controller in 2-4 sentences using ONLY the JSON context; cite case ids, sources and rupee amounts (Indian format). If the context lacks the answer, say what you'd need. Context:\n${JSON.stringify(context).slice(0, 12000)}` },
      ...history.map((h) => ({ role: (h.role === "user" ? "user" : "assistant") as "user" | "assistant", content: h.content })),
    ],
    { maxTokens: 300 },
  );
  const text = answer ?? fallback(question, context, workItemId);
  run("INSERT INTO messages (company_id, scope, role, author, content, created_at) VALUES (?,?,?,?,?,?)", id, scope, "agent", author, text, now());
  return { author, answer: text };
});

function fallback(q: string, ctx: any, wi?: string) {
  if (wi) {
    const f = ctx.finding;
    if (!f) return "I'm still gathering sources for this case.";
    return `${f.headline}. ${f.trusted} ${ctx.decision?.why ?? ""} Evidence: ${f.rows.map((r: any) => `${r.label} ${r.value}${r.delta ? ` (${r.delta})` : ""}`).join("; ")}.`;
  }
  const open = (ctx.openCases ?? []).sort((a: any, b: any) => b.atStake - a.atStake);
  const done = (ctx.doneCases ?? []).filter((d: any) => d.resolution === "executed");
  if (/block|close|pending|waiting/i.test(q)) return open.length ? `${open.length} case(s) are open; the biggest is ${open[0].id} ${open[0].title} with ${inr(open[0].atStake)} at stake (${open[0].status === "NEEDS_YOU" ? "waiting on you" : "agents working"}).` : "Nothing is blocking close right now.";
  const all = [...open, ...done].filter((x: any) => (x.atStake ?? x.impact) > 0).sort((a: any, b: any) => (b.atStake ?? b.impact) - (a.atStake ?? a.impact));
  if (!all.length) return "No discrepancies found yet — agents are still syncing sources.";
  return `Largest discrepancies: ${all.slice(0, 3).map((x: any) => `${x.id} ${x.title} — ${inr(x.atStake ?? x.impact)}${x.headline ? ` (${x.headline})` : ""}`).join("; ")}.`;
}

export const GET = handle<{ id: string }>((req, { id }) => {
  const url = new URL(req.url);
  const wi = url.searchParams.get("wi");
  const scope = wi ? `wi:${wi}` : "ask";
  return { messages: all<any>("SELECT * FROM messages WHERE company_id = ? AND scope = ? ORDER BY id", id, scope).map((m) => ({ ...m, meta: j(m.meta, {}) })), company: get<any>("SELECT controller FROM companies WHERE id = ?", id) };
});
