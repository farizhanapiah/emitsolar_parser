// End-to-end verification against the running dev server.
//
//   1. Add your key:   cp .env.local.example .env.local  (then edit ANTHROPIC_API_KEY)
//   2. Start the app:  npm run dev
//   3. In another tab: node scripts/verify.mjs
//
// POSTs both sample bills to /api/parse and checks the headline fields.

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const BASE = process.env.BASE_URL || "http://localhost:3000";

const cases = [
  {
    file: "bills/210142836703_001366540105_Jun2026.pdf",
    type: "application/pdf",
    // This sample is anonymized: the bill masks both the name and the account
    // number as "2101428367XX". Faithful transcription -> masked value in the
    // filename. (The unmasked number only lives in the sample's filename.)
    expectFilename: "2101428367XX_2101428367XX.json",
    checks: (d) => [
      ["tariff", d.account.tariff_type?.includes("Domestik Am"), d.account.tariff_type],
      ["current_charges=432.78", d.summary.current_charges === 432.78, d.summary.current_charges],
      ["previous_balance=394.65", d.summary.previous_balance === 394.65, d.summary.previous_balance],
      ["total=827.45", d.summary.total_amount_due === 827.45, d.summary.total_amount_due],
      ["kwh=899", d.charges.total_consumption_kwh === 899, d.charges.total_consumption_kwh],
      ["history=6", d.consumption_history.length === 6, d.consumption_history.length],
      ["tou is null", d.tou === null, d.tou],
      ["nem is null", d.nem === null, d.nem],
      ["name redacted -> null", d.customer.name === null, d.customer.name],
    ],
  },
  {
    file: "bills/210384294802_000174505535_May2026.pdf",
    type: "application/pdf",
    expectFilename: "DANISH_A_L_THANGARAJOO_210384294802.json",
    checks: (d) => [
      ["name=DANISH...", /DANISH/i.test(d.customer.name || ""), d.customer.name],
      ["tariff ToU", /ToU/i.test(d.account.tariff_type || ""), d.account.tariff_type],
      ["tou populated", d.tou !== null, d.tou],
      ["peak=149", d.tou?.peak_kwh === 149, d.tou?.peak_kwh],
      ["offpeak=776", d.tou?.offpeak_kwh === 776, d.tou?.offpeak_kwh],
      ["nem populated", d.nem !== null, !!d.nem],
      ["service_tax=11.90", d.charges.service_tax === 11.9, d.charges.service_tax],
      ["total=40.90", d.summary.total_amount_due === 40.9, d.summary.total_amount_due],
    ],
  },
];

let failures = 0;

for (const c of cases) {
  console.log(`\n=== ${c.file} ===`);
  const buf = await readFile(join(root, c.file));
  const form = new FormData();
  form.append("file", new Blob([buf], { type: c.type }), c.file.split("/").pop());

  let res, json;
  try {
    res = await fetch(`${BASE}/api/parse`, { method: "POST", body: form });
    json = await res.json();
  } catch (e) {
    console.error("  ✗ request failed:", e.message, "\n  Is `npm run dev` running?");
    failures++;
    continue;
  }
  if (!res.ok) {
    console.error(`  ✗ ${res.status}:`, json.error || json);
    failures++;
    continue;
  }

  const okName = json.filename === c.expectFilename;
  console.log(`  ${okName ? "✓" : "✗"} filename: ${json.filename}${okName ? "" : ` (expected ${c.expectFilename})`}`);
  if (!okName) failures++;

  for (const [label, pass, actual] of c.checks(json.data)) {
    console.log(`  ${pass ? "✓" : "✗"} ${label}${pass ? "" : `  (got: ${JSON.stringify(actual)})`}`);
    if (!pass) failures++;
  }
}

console.log(`\n${failures === 0 ? "✓ ALL CHECKS PASSED" : `✗ ${failures} check(s) failed`}`);
process.exit(failures === 0 ? 0 : 1);
