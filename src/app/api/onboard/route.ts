import { handle } from "@/server/http";
import { startCompany } from "@/server/onboarding";

export const POST = handle(async (req) => {
  const body = (await req.json()) as { name: string; website?: string; about?: string; controller?: string };
  if (!body.name?.trim()) throw new Error("Company name is required");
  return { id: await startCompany(body) };
});
