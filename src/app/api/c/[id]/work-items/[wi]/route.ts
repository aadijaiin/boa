import { handle, notFound } from "@/server/http";
import { workItemDetail } from "@/server/queries";

export const dynamic = "force-dynamic";
export const GET = handle<{ id: string; wi: string }>(async (_req, { id, wi }) => (await workItemDetail(id, wi)) ?? notFound());
