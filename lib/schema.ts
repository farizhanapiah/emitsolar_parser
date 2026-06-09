import { z } from "zod";

/**
 * Faithful, structured representation of a TNB electricity bill.
 *
 * One schema serves all sample formats:
 *  - Domestik Am   (flat single tariff, with a 6-month consumption history)
 *  - Domestik ToU  (peak / off-peak split)  -> `tou` populated
 *  - NEM / solar   (net energy metering)    -> `nem` populated
 *
 * All money values are in RM; signs are preserved exactly as printed (e.g. the
 * Insentif Cekap Tenaga rebate stays negative, NEM export credits stay negative).
 *
 * Robustness: the model is told to emit JSON numbers and to use null for absent
 * fields, but it occasionally (a) returns a numeric string ("RM1,366.50") or
 * (b) omits an absent key entirely instead of sending null. The helpers below
 * tolerate both — numeric strings are coerced, and missing/undefined optional
 * fields normalize to null — so the output shape stays stable for Phase 2.
 */

/** Strip currency/units/thousands separators from a numeric string. */
function cleanNumber(v: unknown): unknown {
  if (typeof v === "string") {
    const cleaned = v.replace(/[^0-9.\-]/g, "");
    if (cleaned === "" || cleaned === "-" || cleaned === ".") return v;
    const n = Number(cleaned);
    return Number.isNaN(n) ? v : n;
  }
  return v;
}

/** Required number, tolerant of numeric strings. */
const num = z.preprocess(cleanNumber, z.number());

/** Nullable number: numeric strings coerced; missing/undefined -> null. */
const nnum = z.preprocess(
  (v) => (v == null ? null : cleanNumber(v)),
  z.number().nullable(),
);

/** Nullable string: missing/undefined -> null. */
const nstr = z.preprocess(
  (v) => (v === undefined ? null : v),
  z.string().nullable(),
);

/** Nullable nested object: missing/undefined -> null. */
function nobj<T extends z.ZodTypeAny>(schema: T) {
  return z.preprocess((v) => (v === undefined ? null : v), schema.nullable());
}

/** Array that defaults to [] when the bill omits the section. */
function arr<T extends z.ZodTypeAny>(item: T) {
  return z.array(item).default([]);
}

const LineItem = z.object({
  /** Charge label exactly as printed, e.g. "Tenaga (RM0.2703/kWh)". */
  label: z.string(),
  /** Plain-English equivalent, e.g. "Energy". */
  label_en: z.string(),
  /** Per-kWh rate when the bill shows one, else null. */
  rate: nnum,
  /** Amount in RM (negative for rebates). */
  amount: num,
});

const Meter = z.object({
  meter_no: z.string(),
  /** Previous reading, when shown. */
  previous: nnum,
  /** Current reading, when shown. */
  current: nnum,
  /** Usage for this meter row. */
  usage: num,
  /** Unit as printed: "kWh", "kW", "kVARh", "kWh P (I)", "kWh O (E)", etc. */
  unit: z.string(),
});

const HistoryItem = z.object({
  /** Month label as printed, e.g. "JAN-26". */
  month: z.string(),
  kwh: num,
  /** Charge for that month in RM. */
  rm: num,
});

const Tou = z.object({
  /** Peak (Puncak) consumption in kWh. */
  peak_kwh: nnum,
  /** Off-peak (Luar Puncak) consumption in kWh. */
  offpeak_kwh: nnum,
});

const NemCreditItem = z.object({
  label: z.string(),
  amount: num,
});

const Nem = z.object({
  import_kwh: nnum,
  export_kwh: nnum,
  net_kwh: nnum,
  nem_balance_kwh: nnum,
  nem_balance_rm: nnum,
  /** NEM balance expiry date as printed, e.g. "31/12/2026". */
  nem_expiry: nstr,
  /** NEM credit/export breakdown rows. */
  credit_line_items: arr(NemCreditItem),
});

const Disconnection = z.object({
  /** Arrears amount that must be paid to avoid disconnection (RM). */
  arrears: nnum,
  /** Pay-by date, as printed. */
  pay_by: nstr,
  /** Start of the disconnection window, as printed. */
  cutoff_from: nstr,
  /** End of the disconnection window, as printed. */
  cutoff_to: nstr,
});

/**
 * What the model extracts from the bill image/PDF. The server wraps this with
 * `schema_version` + `source` metadata to form the final BillDocument.
 */
export const BillExtractionSchema = z.object({
  customer: z.object({
    /** Customer name, or null when redacted on the bill. */
    name: nstr,
    address: nstr,
  }),
  account: z.object({
    /** No. Akaun — the account number; also used as the file "billnumber". */
    account_number: z.string(),
    /** No. Invois — the invoice number, when present. */
    invoice_number: nstr,
    /** Tarif, e.g. "Domestik Am", "Domestik ToU". */
    tariff_type: nstr,
    /** Jenis Bacaan, e.g. "Bacaan Sebenar". */
    reading_type: nstr,
    /** Tarikh Bil. */
    bill_date: nstr,
    billing_period: z.object({
      start: nstr,
      end: nstr,
      days: nnum,
    }),
    /** Deposit Sekuriti in RM, when shown. */
    security_deposit: nnum,
  }),
  summary: z.object({
    /** Baki Terdahulu (previous unpaid balance), RM. */
    previous_balance: nnum,
    /** Caj Semasa (current period charges), RM. */
    current_charges: nnum,
    /** Pelarasan Penggenapan (rounding adjustment), RM. */
    rounding_adjustment: nnum,
    /** Jumlah Bil (total to pay), RM. */
    total_amount_due: nnum,
    /** Due date, as printed. */
    due_date: nstr,
  }),
  charges: z.object({
    /** Jumlah Penggunaan — total consumption in kWh for the period. */
    total_consumption_kwh: nnum,
    /**
     * The Pecahan Pengiraan Bil breakdown rows: Tenaga, AFA (one row per band),
     * Kapasiti, Caj Rangkaian, Caj Peruncitan, Insentif Cekap Tenaga, etc.
     */
    line_items: arr(LineItem),
    /** Cukai Perkhidmatan / Service Tax (8%), RM. */
    service_tax: nnum,
    /** KWTBB (1.6% renewable energy levy), RM. */
    kwtbb: nnum,
  }),
  /** Peak/off-peak split for Domestik ToU bills; null for flat tariffs. */
  tou: nobj(Tou),
  /** NEM (net energy metering / solar) details; null for non-NEM bills. */
  nem: nobj(Nem),
  /** Meter readings table. */
  meters: arr(Meter),
  /** 6-month consumption history chart; empty array when not on the bill. */
  consumption_history: arr(HistoryItem),
  /** Disconnection notice, when present. */
  disconnection_notice: nobj(Disconnection),
});

export type BillExtraction = z.infer<typeof BillExtractionSchema>;

/**
 * JSON Schema for the extraction, used as a (non-strict) tool input_schema so
 * Claude returns a structured object. We deliberately do NOT use strict
 * structured outputs here: this schema has well over 16 nullable/union-typed
 * fields, which exceeds the structured-outputs union limit. Non-strict tool use
 * has no such limit; we validate (and coerce) the result with Zod after.
 */
export const BILL_TOOL_INPUT_SCHEMA = (() => {
  const schema = z.toJSONSchema(BillExtractionSchema, {
    target: "draft-2020-12",
    io: "input",
  }) as Record<string, unknown>;
  delete schema.$schema;
  return schema;
})();

export const SCHEMA_VERSION = "1.0";

/** Final document returned to the client and downloaded as JSON. */
export type BillDocument = {
  schema_version: string;
  source: {
    file_type: "pdf" | "image";
    parsed_at: string;
  };
} & BillExtraction;
