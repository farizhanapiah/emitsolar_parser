# Emit Solar — TNB Bill Parser (Phase 1)

Upload a TNB electricity bill (PDF or image), extract a faithful **structured JSON**
representation via the Claude API, then **preview and download** it as
`[name]_[billnumber].json`. Bills are processed in memory and **never stored**.

This is the Phase 1 foundation for the larger Emit Solar "Bill Decoder" — the JSON
it produces is the input for the Phase 2 visualizer.

## Stack

Next.js (App Router, TypeScript) · `@anthropic-ai/sdk` · Zod structured outputs.
The Claude API key lives only on the server (`app/api/parse/route.ts`).

## Setup

```bash
npm install
cp .env.local.example .env.local      # then edit ANTHROPIC_API_KEY
npm run dev                           # http://localhost:3000
```

Model defaults to `claude-opus-4-8`; override with `BILL_PARSER_MODEL`
(e.g. `claude-sonnet-4-6` for a cheaper run).

## Verify

Sample bills are **not** included in this repo (they contain customer data).
Put your own TNB bills in a local `bills/` folder, then with the dev server
running and a key set:

```bash
node scripts/verify.mjs
```

`scripts/verify.mjs` POSTs the bills it references to `/api/parse` and checks the
headline fields and output filenames for the two formats (Domestik Am, and
Domestik ToU + NEM). Adjust the expected values in the script to match your bills.

## What it extracts

One JSON schema ([`lib/schema.ts`](lib/schema.ts)) covers all formats:
account / invoice / billing period, the full charge breakdown (Tenaga, AFA bands,
Kapasiti, Caj Rangkaian, Caj Peruncitan, Insentif Cekap Tenaga, Service Tax,
KWTBB), meter readings, 6-month consumption history, and — when present —
`tou` (peak/off-peak) and `nem` (solar export credits + balance).

## Layout

```
app/page.tsx            upload → parse → preview → download
app/api/parse/route.ts  file in, structured JSON out (holds the API key)
lib/schema.ts           Zod schema (superset of all bill formats) + types
lib/prompt.ts           extraction system prompt
lib/filename.ts         builds [name]_[billnumber].json
lib/anthropic.ts        server-only Anthropic client
components/             Uploader, JsonPreview
scripts/verify.mjs      end-to-end check against local bills (provide your own)
```
