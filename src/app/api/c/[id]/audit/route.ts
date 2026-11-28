import { verifyChain } from "@/server/audit";
import { handle } from "@/server/http";
import { auditLog } from "@/server/queries";

export const dynamic = "force-dynamic";
export const GET = handle<{ id: string }>((_req, { id }) => ({ entries: auditLog(id), chain: verifyChain(id) }));
