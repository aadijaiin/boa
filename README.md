# boa — an autonomous finance team for any company

*boa: a board of agents.* A team of finance agents that learns your company from your own records and a short interview. It forms itself around the seats you need, then reconciles, disputes and recovers money on its own. Every call it makes is explained, and nothing that matters happens without a person's OK.

**Seats it fills:** payables reconciliation, revenue assurance, GST/TDS compliance, trade-scheme and procurement audit. A controls lead keeps the rulebook.

## What it does

| | |
|---|---|
| **Onboards any company** | Drop CSV/Excel/PDF/Tally XML/JSON files, paste a Google Sheets link, or connect Postgres/MySQL/SQLite read-only. The **Data Steward** maps each table onto canonical finance records (invoice, PO, GRN, claim, meter, contract…) and flags what disagrees. A research agent reads your website. An interviewer asks macro then micro questions, informed by what the data showed. Each answer grows a **company knowledge graph**. |
| **Forms its own team** | Roles are picked from the cases your data will actually produce, plus what you said, each with a reason specific to your company. Starting rules are mined from your past payables, and you approve them. |
| **Visual layer** | The canvas shows you at the centre with your agents in orbit. Work cards appear as each agent produces them. Animated edges show hand-offs between agents, and "needs you" edges pulse to the centre. The knowledge graph tab shows the agents laid over the processes they own. |
| **Explainable** | Every finding shows the sources, which ones disagree, which one was trusted and why, and the cited clause or rule. Ask any agent "where do these numbers come from?" |
| **Human in the loop** | Agents never approve; the **gateway** enforces this in code, along with tool permissions, money limits, maker ≠ checker and checks that cited policies exist. You can Approve, Reject or say **"Yes, but…"**, and the agent reworks the plan. |
| **Self-learning** | Each correction becomes a precedent. Two of the same shape make the Controls Lead propose a general rule with the evidence attached. Once you approve it, later cases settle on their own. A judgement call from March changes a claim in November. |
| **Audit** | An append-only, SHA-256 hash-chained log; the database rejects updates and deletes. Denied attempts are recorded too. "Test the guardrails" makes agents try forbidden actions live. |

## Run it

```bash
npm install
cp .env.example .env.local   # add NVIDIA_API_KEY (build.nvidia.com) — optional
npm run dev                  # http://localhost:3000
```

- `/c/sarvam` and `/c/amul` are the live demo companies. Records arrive every ~9 s, and **Simulate event** adds more.
- `/onboard` onboards a new company. Pick **Sarvam AI** or **Amul** to replay their onboarding from the sample files in `public/samples/`, or bring your own files.
- **Reset demo** reseeds a demo company.

### LLM: NVIDIA NIM
`NVIDIA_API_KEY` switches on NIM (OpenAI-compatible, `https://integrate.api.nvidia.com/v1`, default model `nvidia/nemotron-3.5-super-vl-120b-a12b`, override with `NIM_MODEL`). NIM handles:
- interview questions and graph extraction
- column mapping for unfamiliar tables
- team reasons
- decision explanations and vendor letters
- "yes, but" parsing
- free-text scenarios and the Ask box

Money math, matching and permissions are deterministic code, never the model. Without a key, every LLM step has a deterministic fallback, so the product still works end to end.

## Proof it works

```bash
npm run eval            # answer key, deterministic
npm run eval -- --llm   # same with NIM explanations (needs key)
```

The eval runs the real runtime on a throwaway DB against **20 planted cases** across both companies. It also checks the learning loop ("yes, but 5%" plus the March precedent → proposed rule → next claim auto-settles), that no agent ever approved anything, and that the audit hash chain verifies. Current score: **24/24 (deterministic)**. The deterministic score checks the plumbing against an answer key written alongside the data; it doesn't measure model judgement.

### Real vs simulated

| Piece | Status |
|---|---|
| File/Sheet/DB connectors, column mapping, dedupe, conflict flags | Real. Works on your files. |
| Reconciliation logic: GPU hours, API usage, 3-way match, GSTR-2B, scheme claims, milk fat/SNF, freight GPS, duplicates | Real, deterministic code |
| Gateway, permissions, maker-checker, hash-chained audit | Real |
| Learning from corrections → proposed policies | Real |
| Sarvam AI / Amul data, contracts, counterparties | **Simulated.** Names used for realism only; not affiliated with either company |
| Emails to vendors, ledger postings, GSTR-2B download | Simulated (drafted and logged, not sent) |

### Deploy to Vercel
boa runs on serverless as-is: there is no background process to keep alive.
- **Database:** set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` (Turso is hosted SQLite, so the schema and audit triggers are unchanged). Without them a deployment falls back to `/tmp`, which resets on every cold start.
- **Agents advance on request.** Every open tab polls `/api/c/:id/events` about once a second; after replying, that request takes the next due steps (`pump()` in `runtime.ts`). A per-case lease in the DB stops two instances running the same step.
- **Live updates** are an `events` table read by cursor, not an in-memory stream, so every instance sees them.
- Add `NVIDIA_API_KEY` as an environment variable for the model features.

```bash
vercel env add TURSO_DATABASE_URL production
vercel env add TURSO_AUTH_TOKEN production
vercel env add NVIDIA_API_KEY production
vercel --prod
```

## Architecture

```
src/server/
  db.ts            libSQL client (Turso, or a local SQLite file), schema, audit triggers
  gateway.ts       every agent write goes through authorize()
  audit.ts         hash chain + verify
  runtime.ts       request-driven pump with leases, case pipeline, approvals, rework, learning, feeds
  bus.ts           events table polled by cursor (works across serverless instances)
  archetypes.ts    agent roles, tools, which roles each case passes through
  domain/checks.ts deterministic checks returning explainable findings
  connectors.ts    CSV/XLSX/JSON/PDF/Tally/Sheets/Postgres/MySQL/SQLite → canonical records + graph
  onboarding.ts    research, interview, graph extraction, team formation, policy mining
  llm.ts           NVIDIA NIM client with JSON validation + fallbacks
src/components/    canvas (React Flow), sidebar, case panel, board, rules, audit, onboarding
scripts/eval.ts    answer-key scoring
```

Product ideas inspired by MOA (trymoa.work); all code here is original.
