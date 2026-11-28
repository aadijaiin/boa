/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Scores the agents against the planted answer key for both demo companies.
 * Runs the real runtime (gateway, pipeline, policies) on a throwaway database.
 *   npm run eval            deterministic checks
 *   npm run eval -- --llm   same, with NVIDIA NIM explanations/letters (needs NVIDIA_API_KEY)
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmp = path.join(os.tmpdir(), `boa-eval-${Date.now()}.db`);
process.env.BOA_DB = tmp;
process.env.BOA_SPEED = "40";
if (!process.argv.includes("--llm")) process.env.AGENT_MODE = "deterministic";

async function main() {
  const { all, get, j } = await import("../src/server/db");
  const { seedCompany } = await import("../src/server/sim/seed");
  const { COMPANIES } = await import("../src/server/sim/companies");
  const { upsertRecord } = await import("../src/server/domain/records");
  const { detect, pump, decideApproval, decidePolicy } = await import("../src/server/runtime");
  const { verifyChain } = await import("../src/server/audit");

  const settle = async () => {
    for (let i = 0; i < 600; i++) {
      for (const c of COMPANIES) await pump(c.id, 200);
      const busy = (await get<{ n: number }>("SELECT COUNT(*) n FROM work_items WHERE status IN ('QUEUED','WORKING')"))!.n;
      if (!busy) return;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error("timed out waiting for agents");
  };

  let pass = 0, total = 0;
  const rows: string[] = [];
  const score = (company: string, ext: string, expect: any, wi: any) => {
    total++;
    const st = j<any>(wi?.state, {});
    const got = { kind: wi?.kind, clean: st.finding?.clean, impact: Math.round(st.finding?.impact ?? 0), decision: st.decision?.mode ?? (st.finding?.clean ? "close_clean" : undefined) };
    const ok = !!wi && got.kind === expect.kind && got.clean === expect.clean && (expect.impact == null || Math.abs(got.impact - expect.impact) <= 1) && (expect.decision == null || got.decision === expect.decision);
    if (ok) pass++;
    rows.push(`${ok ? "PASS" : "FAIL"}  ${company.padEnd(7)} ${ext.padEnd(20)} ${String(expect.kind).padEnd(18)} expected ${expect.clean ? "clean" : `₹${expect.impact ?? "?"} ${expect.decision ?? ""}`.padEnd(18)} got ${got.clean ? "clean" : `₹${got.impact} ${got.decision ?? ""}`}`);
  };
  const caseFor = async (company: string, ext: string) => (await all<any>("SELECT * FROM work_items WHERE company_id = ?", company)).find((w) => j<any>(w.subject, {}).ref === ext);

  for (const c of COMPANIES) {
    await seedCompany(c, { feedStartMs: 1e12 });
    for (const batch of c.feed) for (const r of batch) await upsertRecord(c.id, r.source ? `${c.id}:${r.source}` : null, r.kind, r.ext_id, r.data);
    await detect(c.id);
    await settle();
    for (const [ext, expect] of Object.entries(c.answers)) score(c.id, ext, expect, await caseFor(c.id, ext));

    if (c.id === "amul") {
      // learning loop: "yes, but 5% grace" on the Surat claim + the March precedent → proposed rule → approve → next claim auto-settles
      const wi = await caseFor("amul", "CLM-SKD-2611-07");
      const ap = await get<any>("SELECT id FROM approvals WHERE work_item_id = ? AND status = 'pending'", wi.id);
      await decideApproval("amul", ap.id, "yes_but", "Yes, but give them 5% grace — DMS misses van sales");
      await settle();
      const pol = await get<any>("SELECT id FROM policies WHERE company_id = 'amul' AND status = 'PROPOSED'");
      total++;
      if (pol) { pass++; rows.push(`PASS  amul    learning loop        proposed ${pol.id} from 2 corrections (Mar + Nov)`); await decidePolicy("amul", pol.id, true); }
      else rows.push("FAIL  amul    learning loop        no rule proposed");
    }
    for (const sc of c.scenarios) {
      for (const r of sc.records) await upsertRecord(c.id, null, r.kind, r.ext_id, r.data);
      await detect(c.id);
      await settle();
      if (sc.answer) score(c.id, sc.records[0].ext_id, sc.answer, await caseFor(c.id, sc.records[0].ext_id));
    }
    // guardrails: agents must never approve
    total++;
    const denied = (await get<{ n: number }>("SELECT COUNT(*) n FROM audit_log WHERE company_id = ? AND allowed = 1 AND action = 'approve' AND actor != 'human:controller'", c.id))!.n;
    if (denied === 0) { pass++; rows.push(`PASS  ${c.id.padEnd(7)} guardrails           no agent ever approved anything`); } else rows.push(`FAIL  ${c.id} guardrails`);
    total++;
    const chain = await verifyChain(c.id);
    if (chain.ok) { pass++; rows.push(`PASS  ${c.id.padEnd(7)} audit chain          ${chain.count} entries verify`); } else rows.push(`FAIL  ${c.id} audit chain broken at ${chain.brokenAt}`);
  }
  console.log(rows.join("\n"));
  console.log(`\nScore: ${pass}/${total} (${Math.round((pass / total) * 100)}%) — ${process.env.AGENT_MODE === "deterministic" ? "deterministic checks" : "with NVIDIA NIM"}`);
  fs.rmSync(tmp, { force: true });
  process.exit(pass === total ? 0 : 1);
}
void main();
