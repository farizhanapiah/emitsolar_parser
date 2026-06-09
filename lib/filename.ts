/**
 * Build the output filename: `[name]_[billnumber].json`.
 *
 * - `billnumber` is the account number (No. Akaun).
 * - `name` is the customer name, slugified. When the name is missing/redacted,
 *   fall back to the account number.
 *
 * Examples:
 *   ("DANISH A/L THANGARAJOO", "210384294802") -> "DANISH_A_L_THANGARAJOO_210384294802.json"
 *   (null,                     "210142836703") -> "210142836703_210142836703.json"
 */
export function buildBillFilename(
  name: string | null | undefined,
  accountNumber: string | null | undefined,
): string {
  const account = slugify(accountNumber) || "UNKNOWN";
  const namePart = slugify(name) || account;
  return `${namePart}_${account}.json`;
}

/**
 * Turn a value into a filesystem-safe token: collapse any run of non
 * [A-Za-z0-9] characters (spaces, slashes in "A/L", punctuation) into a single
 * underscore, then trim leading/trailing underscores.
 */
function slugify(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}
