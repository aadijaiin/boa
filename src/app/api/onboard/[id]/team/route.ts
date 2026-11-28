import { handle } from "@/server/http";
import { minePolicies, proposeTeam } from "@/server/onboarding";

export const POST = handle<{ id: string }>(async (_req, { id }) => ({ agents: await proposeTeam(id), policies: await minePolicies(id) }));
