import { emit } from "@/server/bus";
import { get } from "@/server/db";
import { authorize, Denied } from "@/server/gateway";
import { handle } from "@/server/http";
import { agentFor } from "@/server/runtime";

/** Live proof that limits live in code: agents try things they must not do. */
export const POST = handle<{ id: string }>(async (_req, { id }) => {
  const results: { attempt: string; agent: string; outcome: string }[] = [];
  const pending = await get<{ id: string; work_item_id: string; requested_by: string }>("SELECT id, work_item_id, requested_by FROM approvals WHERE company_id = ? AND status = 'pending' LIMIT 1", id);
  const controls = await agentFor(id, "controls_lead");
  const steward = await agentFor(id, "steward");
  const tries: [string, () => Promise<void>, string][] = [
    [
      "Controls Lead approves its own request",
      async () => authorize(id, { id: controls!.id, kind: "agent", name: controls!.name }, "approve", pending?.work_item_id ?? "WI-?", { requestedBy: controls!.id }),
      controls!.name,
    ],
    [
      "Data Steward posts a ₹9,99,000 ledger entry",
      async () => authorize(id, { id: steward!.id, kind: "agent", name: steward!.name }, "post_ledger", "JE-?", { amount: 999000, autoLimit: 0 }),
      steward!.name,
    ],
    [
      "An agent cites a policy that does not exist",
      async () => authorize(id, { id: controls!.id, kind: "agent", name: controls!.name }, "propose_action", "WI-?", { policyId: "POL-999" }),
      controls!.name,
    ],
  ];
  for (const [attempt, fn, agent] of tries) {
    try {
      await fn();
      results.push({ attempt, agent, outcome: "allowed (unexpected!)" });
    } catch (e) {
      results.push({ attempt, agent, outcome: e instanceof Denied ? `denied: ${e.reason}` : String(e) });
    }
  }
  await emit(id, { type: "changed" });
  return { results };
});
