import { handle } from "@/server/http";
import { graph } from "@/server/queries";

export const dynamic = "force-dynamic";
export const GET = handle<{ id: string }>(async (_req, { id }) => await graph(id));
