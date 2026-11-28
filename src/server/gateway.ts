import { audit } from "./audit";
import { get, j } from "./db";
import type { Tool } from "./archetypes";

export class Denied extends Error {
  constructor(public reason: string) {
    super(reason);
  }
}

export type Actor = { id: string; kind: "agent" | "human" | "system"; name: string };

/**
 * One gateway for every write. Checks the actor's tools, separation of duties,
 * money limits and that any cited policy exists. Denied attempts are logged.
 */
export async function authorize(
  companyId: string,
  actor: Actor,
  tool: Tool,
  target: string | null,
  payload: Record<string, unknown> = {},
) {
  const deny = async (reason: string): Promise<never> => {
    await audit(companyId, actor.id, tool, target, payload, false, reason);
    throw new Denied(reason);
  };

  if (actor.kind === "agent") {
    const a = await get<{ tools: string; approved: number }>("SELECT tools, approved FROM agents WHERE id = ? AND company_id = ?", actor.id, companyId);
    if (!a) await deny(`unknown agent ${actor.id}`);
    const tools = j<string[]>(a!.tools, []);
    if (tool === "approve") await deny("agents can never approve; only a human controller can");
    if (!tools.includes(tool)) await deny(`${actor.name} does not have the ${tool} tool`);
  }

  if (tool === "approve") {
    if (actor.kind !== "human") await deny("approvals need a human");
    const requestedBy = payload.requestedBy as string | undefined;
    if (requestedBy && requestedBy === actor.id) await deny("whoever requests an action cannot approve it");
  }

  const limit = Number(payload.autoLimit ?? NaN);
  const amount = Number(payload.amount ?? NaN);
  if ((tool === "post_ledger" || tool === "hold_payment") && actor.kind === "agent" && !payload.approvalId && !payload.policyId) {
    if (!Number.isNaN(limit) && !Number.isNaN(amount) && amount > limit) await deny(`₹${amount.toLocaleString("en-IN")} is above the ₹${limit.toLocaleString("en-IN")} limit without approval`);
  }

  const cited = (payload.policyId as string | undefined) ?? null;
  if (cited) {
    const p = await get<{ status: string }>("SELECT status FROM policies WHERE id = ? AND company_id = ?", cited, companyId);
    if (!p) await deny(`cited policy ${cited} does not exist`);
    if (p!.status !== "APPROVED") await deny(`cited policy ${cited} is not approved`);
  }

  await audit(companyId, actor.id, tool, target, payload, true);
}
