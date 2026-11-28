import { verifyChain } from "@/server/audit";
import { handle } from "@/server/http";
import { auditLog } from "@/server/queries";

export const dynamic = "force-dynamic";
export const GET = handle<{ id: string }>(async (_req, { id }) => ({ entries: await auditLog(id), chain: await verifyChain(id) }));
