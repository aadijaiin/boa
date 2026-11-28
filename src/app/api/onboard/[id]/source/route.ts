import fs from "node:fs";
import path from "node:path";
import { ingest, readDatabase, readFile, readSheet } from "@/server/connectors";
import { handle } from "@/server/http";
import { summarizeText } from "@/server/onboarding";

/* eslint-disable @typescript-eslint/no-explicit-any */
const TYPE_LABEL: Record<string, string> = { csv: "CSV", xlsx: "Excel", json: "JSON", tally: "Tally XML", pdf: "PDF", text: "Notes" };

export const POST = handle<{ id: string }>(async (req, { id }) => {
  const ct = req.headers.get("content-type") ?? "";
  const results: any[] = [];

  if (ct.includes("multipart/form-data")) {
    const form = await req.formData();
    for (const f of form.getAll("files")) {
      if (typeof f === "string") continue;
      const buf = Buffer.from(await f.arrayBuffer());
      results.push(await fromFile(id, f.name, buf));
    }
    return { sources: results };
  }

  const body = (await req.json()) as { sheet?: string; db?: string; notes?: string; pack?: string };
  if (body.pack) {
    if (!/^[a-z]+$/.test(body.pack)) throw new Error("bad pack");
    const dir = path.join(process.cwd(), "public", "samples", body.pack);
    for (const f of fs.readdirSync(dir).filter((x) => x !== "manifest.json")) {
      const full = path.join(dir, f);
      if (f.endsWith(".sqlite")) {
        const tables = await readDatabase(full);
        results.push(await ingest(id, { type: "sqlite", name: `ERP replica (${f})`, detail: `${tables.length} tables` }, tables));
      } else results.push(await fromFile(id, f, fs.readFileSync(full)));
    }
    return { sources: results };
  }
  if (body.sheet) {
    const tables = await readSheet(body.sheet);
    return { sources: [await ingest(id, { type: "sheet", name: "Google Sheet", detail: body.sheet }, tables)] };
  }
  if (body.db) {
    const tables = await readDatabase(body.db.trim());
    const kind = body.db.startsWith("postgres") ? "postgres" : body.db.startsWith("mysql") ? "mysql" : "sqlite";
    return { sources: [await ingest(id, { type: kind, name: `${kind === "sqlite" ? "SQLite" : kind === "mysql" ? "MySQL" : "Postgres"} database`, detail: `${tables.length} tables, read-only` }, tables)] };
  }
  if (body.notes) {
    const summary = await summarizeText(id, body.notes, "Pasted notes");
    return { sources: [{ ...(await ingest(id, { type: "text", name: "Pasted notes" }, [], body.notes)), summary }] };
  }
  throw new Error("Nothing to ingest");
});

async function fromFile(id: string, name: string, buf: Buffer) {
  const { type, tables, text } = await readFile(name, buf);
  const r = await ingest(id, { type, name, detail: TYPE_LABEL[type] ?? type }, tables, text);
  if (text && !tables.length) return { ...r, summary: await summarizeText(id, text, name) };
  return r;
}
