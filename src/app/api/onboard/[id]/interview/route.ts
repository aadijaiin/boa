import { all, j } from "@/server/db";
import { handle } from "@/server/http";
import { answer, dataSummary, nextQuestion } from "@/server/onboarding";

export const GET = handle<{ id: string }>(async (_req, { id }) => ({
  next: await nextQuestion(id),
  transcript: (await all("SELECT role, content, meta FROM messages WHERE company_id = ? AND scope = 'onboarding' ORDER BY id", id)).map((m: { role: string; content: string; meta: string }) => ({ ...m, meta: j(m.meta, {}) })),
  data: await dataSummary(id),
}));

export const POST = handle<{ id: string }>(async (req, { id }) => {
  const { text } = (await req.json()) as { text: string };
  const r = await answer(id, text);
  return { added: r.added, next: await nextQuestion(id) };
});
