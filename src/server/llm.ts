import OpenAI from "openai";
import type { z } from "zod";

/**
 * NVIDIA NIM through its OpenAI-compatible API. Every call has a deterministic
 * fallback, so the product keeps working (and stays explainable) without a key.
 */
const BASE = process.env.NIM_BASE_URL || "https://integrate.api.nvidia.com/v1";
export const MODEL = process.env.NIM_MODEL || "nvidia/nemotron-3.5-super-vl-120b-a12b";

let client: OpenAI | null = null;
function nim() {
  const key = process.env.NVIDIA_API_KEY;
  if (!key) return null;
  if (!client) client = new OpenAI({ apiKey: key, baseURL: BASE, timeout: 25_000, maxRetries: 1 });
  return client;
}

export function llmEnabled() {
  return !!process.env.NVIDIA_API_KEY && process.env.AGENT_MODE !== "deterministic";
}

export function llmLabel() {
  return llmEnabled() ? `NVIDIA NIM · ${MODEL}` : "Deterministic mode (no NVIDIA_API_KEY)";
}

type Msg = { role: "system" | "user" | "assistant"; content: string };

export async function chat(messages: Msg[], opts: { temperature?: number; maxTokens?: number } = {}) {
  const c = nim();
  if (!c || !llmEnabled()) return null;
  try {
    // Nemotron 3.5 reasons by default and can spend the whole budget thinking; these calls are short and structured.
    const body = {
      model: MODEL,
      messages,
      temperature: opts.temperature ?? 0.2,
      max_tokens: opts.maxTokens ?? 700,
      ...(process.env.NIM_THINKING === "on" ? {} : { chat_template_kwargs: { enable_thinking: false } }),
    };
    const r = await c.chat.completions.create(body as Parameters<typeof c.chat.completions.create>[0] & { stream?: false });
    // reasoning models (Nemotron, DeepSeek) may prepend a <think> block — drop it
    if (!r.choices[0]?.message?.content) console.warn("[nim] no content, finish:", r.choices[0]?.finish_reason);
    const text = r.choices[0]?.message?.content?.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    return text ? dedupe(text) : null;
  } catch (e) {
    console.warn("[nim] chat failed:", (e as Error).message);
    return null;
  }
}

function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.search(/[\[{]/);
  if (start < 0) throw new Error("no json");
  // walk to the matching close bracket, so trailing prose or a second object is ignored
  let depth = 0;
  let inStr = false;
  for (let i = start; i < body.length; i++) {
    const ch = body[i];
    if (inStr) {
      if (ch === "\\") i++;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{" || ch === "[") depth++;
    else if (ch === "}" || ch === "]") {
      depth--;
      if (depth === 0) return JSON.parse(body.slice(start, i + 1));
    }
  }
  return JSON.parse(body.slice(start));
}

/** Ask for JSON matching a zod schema; one repair attempt; null on failure. */
export async function json<T>(schema: z.ZodType<T>, system: string, user: string, maxTokens = 900): Promise<T | null> {
  const sys = `${system}\nRespond with ONLY valid JSON. No prose, no markdown fences.`;
  const first = await chat([{ role: "system", content: sys }, { role: "user", content: user }], { maxTokens, temperature: 0.1 });
  if (!first) {
    console.warn("[nim] empty reply");
    return null;
  }
  try {
    return schema.parse(extractJson(first));
  } catch (e) {
    console.warn("[nim] invalid json:", (e as Error).message.slice(0, 200), "| reply:", first.slice(0, 200));
    const repair = await chat(
      [
        { role: "system", content: sys },
        { role: "user", content: user },
        { role: "assistant", content: first },
        { role: "user", content: `That did not validate (${(e as Error).message.slice(0, 300)}). Return corrected JSON only.` },
      ],
      { maxTokens, temperature: 0 },
    );
    if (!repair) return null;
    try {
      return schema.parse(extractJson(repair));
    } catch (e2) {
      console.warn("[nim] repair failed:", (e2 as Error).message.slice(0, 200));
      return null;
    }
  }
}

/** Models occasionally emit the same reply twice back to back; keep one copy. */
export function dedupe(text: string) {
  const t = text.trim();
  const half = Math.floor(t.length / 2);
  for (let n = half - 3; n <= half + 3; n++) {
    if (n > 20 && t.slice(0, n).trim() === t.slice(n).trim()) return t.slice(0, n).trim();
  }
  return t;
}
