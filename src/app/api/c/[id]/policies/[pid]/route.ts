import { handle } from "@/server/http";
import { decidePolicy } from "@/server/runtime";

export const POST = handle<{ id: string; pid: string }>(async (req, { id, pid }) => {
  const body = (await req.json()) as { approve: boolean };
  await decidePolicy(id, pid, !!body.approve);
  return { ok: true };
});
