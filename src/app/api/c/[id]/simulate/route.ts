import { z } from "zod";
import { audit } from "@/server/audit";
import { CANONICAL, upsertRecord } from "@/server/domain/records";
import { handle } from "@/server/http";
import { json } from "@/server/llm";
import { detect } from "@/server/runtime";
import { companySeed } from "@/server/sim/companies";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const POST = handle<{ id: string }>(async (req, { id }) => {
  const body = (await req.json()) as { scenarioId?: string; text?: string };
  if (body.scenarioId) {
    const sc = companySeed(id)?.scenarios.find((s) => s.id === body.scenarioId);
    if (!sc) throw new Error("unknown scenario");
    for (const r of sc.records) await upsertRecord(id, r.source ? `${id}:${r.source}` : null, r.kind, r.ext_id, r.data);
    await audit(id, "human:controller", "simulate_event", sc.id, { title: sc.title });
    return { created: await detect(id) };
  }
  if (body.text) {
    const kinds = ["gpu_invoice_line", "customer_invoice", "purchase_invoice", "scheme_claim", "milk_bill", "freight_invoice", "instance_lifecycle", "job_log", "api_meter", "gstr2b", "po", "grn", "secondary_sales", "milk_quality", "trip_log"];
    const schema = z.object({ records: z.array(z.preprocess((v: any) => (v && typeof v === "object" && !v.data ? (({ kind, ext_id, ...rest }) => ({ kind, ext_id: ext_id ?? rest.id ?? rest.invoice_no ?? rest.line_id ?? rest.instance_id ?? rest.job_id, data: rest }))(v) : v), z.object({ kind: z.string(), ext_id: z.coerce.string(), data: z.record(z.string(), z.any()) }))).transform((rs) => rs.filter((r) => kinds.includes(r.kind))).refine((rs) => rs.length > 0) });
    const spec = kinds.map((k) => `${k}: ${CANONICAL[k].fields.join(", ")}`).join("\n");
    const out = await json(
      schema,
      `Turn a judge's free-text finance scenario into canonical records for an autonomous finance system. Record kinds and fields:\n${spec}\nInclude the evidence records needed to check the case (e.g. a GPU invoice line plus its instance_lifecycle and job_log; a scheme_claim plus secondary_sales; a purchase_invoice plus po and grn). Numbers are plain numbers in INR. Use existing contract_id values if mentioned, else omit. Make ext_ids unique (prefix JUDGE-). Shape: {"records": [{"kind": "gpu_invoice_line", "ext_id": "JUDGE-1", "data": {"line_id": "JUDGE-1", "...": "..."}}]}`,
      body.text,
      1400,
    );
    if (!out) return Response.json({ error: "Free-text scenarios need NVIDIA_API_KEY. Pick a prepared scenario instead." }, { status: 400 });
    const tag = `J${Date.now().toString(36).slice(-4).toUpperCase()}-`;
    const recs = JSON.parse(JSON.stringify(out.records).replaceAll("JUDGE-", tag)) as typeof out.records;
    for (const r of recs) {
      const key = CANONICAL[r.kind].key;
      const ext = r.data[key] != null && String(r.data[key]).trim() ? String(r.data[key]) : r.ext_id;
      await upsertRecord(id, null, r.kind, ext, { ...r.data, [key]: ext } as any);
    }
    await audit(id, "human:controller", "simulate_event", "free-text", { text: body.text, records: out.records.length });
    return { created: await detect(id), records: recs };
  }
  throw new Error("scenarioId or text required");
});
