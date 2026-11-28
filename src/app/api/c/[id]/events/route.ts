import { eventsAfter, lastEventId, pruneEvents } from "@/server/bus";
import { handle } from "@/server/http";
import { pump } from "@/server/runtime";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Replaces a server-push stream (which can't span serverless instances).
 * Each poll first lets the agents take their due steps (short budget),
 * then returns everything that happened since the client's cursor.
 */
export const GET = handle<{ id: string }>(async (req, { id }) => {
  const after = Number(new URL(req.url).searchParams.get("after") ?? -1);
  try {
    await pump(id, 2500);
    if (Math.random() < 0.02) await pruneEvents();
  } catch (e) {
    console.error("[pump]", e);
  }
  if (after < 0) return { cursor: await lastEventId(id), events: [] };
  const events = await eventsAfter(id, after);
  return { cursor: events.length ? events[events.length - 1].id : after, events };
});
