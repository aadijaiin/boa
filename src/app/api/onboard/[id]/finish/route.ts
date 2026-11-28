import { handle } from "@/server/http";
import { finish } from "@/server/onboarding";

export const POST = handle<{ id: string }>(async (req, { id }) => {
  const body = (await req.json()) as { agents: string[]; policies: string[]; controller?: string };
  return await finish(id, body.agents ?? [], body.policies ?? [], body.controller);
});
