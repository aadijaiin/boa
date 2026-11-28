import { handle } from "@/server/http";
import { decideApproval } from "@/server/runtime";

export const POST = handle<{ id: string; ap: string }>(async (req, { id, ap }) => {
  const body = (await req.json()) as { decision: "approve" | "reject" | "yes_but"; note?: string };
  await decideApproval(id, ap, body.decision, body.note ?? "");
  return { ok: true };
});
