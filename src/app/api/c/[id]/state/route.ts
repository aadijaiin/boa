import { handle, notFound } from "@/server/http";
import { snapshot } from "@/server/queries";

export const dynamic = "force-dynamic";
export const GET = handle<{ id: string }>((_req, { id }) => snapshot(id) ?? notFound());
