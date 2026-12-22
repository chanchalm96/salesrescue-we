import "server-only";

import { asText, getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { digitsOnly, normalizeBdPhone } from "@/lib/phone";

/** Most customers one paste or file can add, and most a shop can keep. */
export const PAST_CUSTOMERS_PER_IMPORT = 5000;
export const PAST_CUSTOMERS_MAX = 20000;

/** A run of digits long enough to be a phone number (English or Bangla digits, +, spaces, dashes). */
const PHONE_RUN = /\+?[0-9০-৯][0-9০-৯ \-()]{8,18}[0-9০-৯]/g;

export type ParsedCustomer = { phone: string; name: string | null };

/**
 * Reads one customer per line: "Name, 01712345678", "01712345678 Name", a CSV row
 * from Excel or Google Sheets, or just the number. Lines without a valid number are skipped.
 */
export function parsePastCustomers(text: string): { customers: ParsedCustomer[]; skipped: number } {
  const seen = new Map<string, ParsedCustomer>();
  let skipped = 0;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let phone: string | null = null;
    let rest = line;
    for (const match of line.match(PHONE_RUN) ?? []) {
      const normalized = normalizeBdPhone(match);
      if (normalized.ok) {
        phone = normalized.phone;
        rest = line.replace(match, " ");
        break;
      }
    }
    if (!phone) {
      skipped += 1;
      continue;
    }
    const name =
      rest
        .split(/[,;\t|]/)
        .map((part) => part.replace(/["']/g, "").trim())
        .find((part) => part && /\p{L}/u.test(part) && !/^\d/.test(part))
        ?.slice(0, 80) ?? null;
    const previous = seen.get(phone);
    if (!previous || (!previous.name && name)) seen.set(phone, { phone, name });
  }
  return { customers: [...seen.values()], skipped };
}

export async function countPastCustomers(storeId: string): Promise<number> {
  const rows = await getSql().query(`SELECT count(*)::int AS n FROM past_customers WHERE store_id = $1`, [storeId]);
  return Number((rows[0] as { n?: number } | undefined)?.n ?? 0);
}

/** Adds the customers; a number already on the list keeps its place and gains a name if it had none. */
export async function addPastCustomers(storeId: string, text: string): Promise<{ added: number; skipped: number; total: number }> {
  const { customers, skipped } = parsePastCustomers(text);
  if (customers.length === 0) throw new HttpError(400, "কোনো সঠিক মোবাইল নম্বর পাওয়া যায়নি। প্রতি লাইনে একজন কাস্টমারের নাম আর নম্বর দিন।");
  if (customers.length > PAST_CUSTOMERS_PER_IMPORT) {
    throw new HttpError(400, "একবারে সর্বোচ্চ ৫০০০ জন যোগ করা যায়। তালিকা ভাগ করে কয়েকবারে দিন।");
  }
  const existing = await countPastCustomers(storeId);
  if (existing + customers.length > PAST_CUSTOMERS_MAX) {
    throw new HttpError(400, "সর্বোচ্চ ২০০০০ জন পুরনো কাস্টমার রাখা যায়।");
  }
  const sql = getSql();
  const rows = await sql.query(
    `INSERT INTO past_customers (store_id, phone_normalized, customer_name)
     SELECT $1, phone, NULLIF(name, '') FROM unnest($2::text[], $3::text[]) AS t(phone, name)
     ON CONFLICT (store_id, phone_normalized)
       DO UPDATE SET customer_name = COALESCE(past_customers.customer_name, EXCLUDED.customer_name)
     RETURNING (xmax = 0) AS inserted`,
    [storeId, customers.map((item) => item.phone), customers.map((item) => item.name ?? "")],
  );
  const added = (Array.isArray(rows) ? rows : []).filter((row) => (row as { inserted?: boolean }).inserted).length;
  return { added, skipped, total: await countPastCustomers(storeId) };
}

/** Removes one number from the list. Returns whether it was there. */
export async function removePastCustomer(storeId: string, phone: string): Promise<boolean> {
  const rows = await getSql().query(
    `DELETE FROM past_customers WHERE store_id = $1 AND phone_normalized = $2 RETURNING phone_normalized`,
    [storeId, phone],
  );
  return Array.isArray(rows) && rows.length > 0;
}

/** How many rows one page of the list shows. */
export const PAST_CUSTOMERS_PAGE = 50;

export type PastCustomerRow = { phone: string; name: string | null };

/**
 * One page of the list, newest first. `query` matches part of the name or part of the
 * number (English or Bangla digits).
 */
export async function listPastCustomers(
  storeId: string,
  options: { query?: string; offset?: number },
): Promise<{ items: PastCustomerRow[]; matched: number }> {
  const query = (options.query ?? "").trim().slice(0, 60);
  const offset = Math.max(0, Math.min(Math.floor(options.offset ?? 0), PAST_CUSTOMERS_MAX));
  const params: unknown[] = [storeId];
  let where = "store_id = $1";
  if (query) {
    // Escape LIKE wildcards so "%" or "_" in the search box match themselves.
    params.push(`%${query.replace(/[\\%_]/g, (char) => `\\${char}`)}%`);
    const nameIndex = params.length;
    const digits = digitsOnly(query);
    if (digits.length >= 3) {
      params.push(`%${digits}%`);
      where += ` AND (customer_name ILIKE $${nameIndex} OR phone_normalized LIKE $${params.length})`;
    } else {
      where += ` AND customer_name ILIKE $${nameIndex}`;
    }
  }
  const sql = getSql();
  const [rows, countRows] = await Promise.all([
    sql.query(
      `SELECT phone_normalized, customer_name FROM past_customers WHERE ${where}
       ORDER BY created_at DESC, phone_normalized LIMIT ${PAST_CUSTOMERS_PAGE} OFFSET ${offset}`,
      params,
    ),
    sql.query(`SELECT count(*)::int AS n FROM past_customers WHERE ${where}`, params),
  ]);
  const items = (Array.isArray(rows) ? rows : []).map((row) => {
    const record = row as Record<string, unknown>;
    return { phone: String(record.phone_normalized), name: asText(record.customer_name) };
  });
  return { items, matched: Number((countRows[0] as { n?: number } | undefined)?.n ?? 0) };
}

export async function clearPastCustomers(storeId: string): Promise<void> {
  await getSql().query(`DELETE FROM past_customers WHERE store_id = $1`, [storeId]);
}

/** The newest few, so the owner can see what went in. */
export async function recentPastCustomers(storeId: string): Promise<{ phone: string; name: string | null }[]> {
  const rows = await getSql().query(
    `SELECT phone_normalized, customer_name FROM past_customers WHERE store_id = $1 ORDER BY created_at DESC LIMIT 5`,
    [storeId],
  );
  return (Array.isArray(rows) ? rows : []).map((row) => {
    const record = row as Record<string, unknown>;
    return { phone: String(record.phone_normalized), name: asText(record.customer_name) };
  });
}
