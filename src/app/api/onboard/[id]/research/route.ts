import { handle } from "@/server/http";
import { research } from "@/server/onboarding";

export const POST = handle<{ id: string }>((_req, { id }) => research(id));
