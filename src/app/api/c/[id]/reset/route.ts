import { handle, notFound } from "@/server/http";
import { companySeed } from "@/server/sim/companies";
import { seedCompany } from "@/server/sim/seed";

export const POST = handle<{ id: string }>((_req, { id }) => {
  const seed = companySeed(id);
  if (!seed) return notFound();
  seedCompany(seed);
  return { ok: true };
});
