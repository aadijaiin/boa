import { handle } from "@/server/http";
import { companies } from "@/server/queries";

export const dynamic = "force-dynamic";
export const GET = handle(async () => ({ companies: await companies() }));
