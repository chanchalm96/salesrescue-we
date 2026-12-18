import "server-only";

import { asBoolean, asNumber, asText, getSql, isUniqueViolation } from "@/lib/db";
import { HttpError } from "@/lib/http";
import type { StoreRecord } from "@/lib/stores";

/** Days a shop keeps working after its paid period ends. */
export const GRACE_DAYS = 3;

export const PAYMENT_METHODS = ["bkash", "nagad"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type AccessState = "active" | "grace" | "locked" | "suspended";

export type StoreAccess = {
  state: AccessState;
  paidUntil: string | null;
  /** Whole days until paid_until (negative once it has passed). Null when never paid. */
  daysLeft: number | null;
  /** Whole days left in the grace period, only while state is "grace". */
  graceDaysLeft: number | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function storeAccess(store: Pick<StoreRecord, "paidUntil" | "suspended">, now = Date.now()): StoreAccess {
  if (store.suspended) return { state: "suspended", paidUntil: store.paidUntil, daysLeft: null, graceDaysLeft: null };
  if (!store.paidUntil) return { state: "locked", paidUntil: null, daysLeft: null, graceDaysLeft: null };
  const until = new Date(store.paidUntil).getTime();
  const daysLeft = Math.ceil((until - now) / DAY_MS);
  if (until > now) return { state: "active", paidUntil: store.paidUntil, daysLeft, graceDaysLeft: null };
  const graceEnd = until + GRACE_DAYS * DAY_MS;
  if (graceEnd > now) {
    return { state: "grace", paidUntil: store.paidUntil, daysLeft, graceDaysLeft: Math.ceil((graceEnd - now) / DAY_MS) };
  }
  return { state: "locked", paidUntil: store.paidUntil, daysLeft, graceDaysLeft: null };
}

export function storeIsServed(store: Pick<StoreRecord, "paidUntil" | "suspended">): boolean {
  const { state } = storeAccess(store);
  return state === "active" || state === "grace";
}

/** SQL condition for stores whose paid features still run (alias is the stores table alias). */
export function servedStoreSql(alias: string): string {
  return `(NOT ${alias}.suspended AND ${alias}.paid_until IS NOT NULL AND ${alias}.paid_until > now() - interval '${GRACE_DAYS} days')`;
}

export const LOCKED_MESSAGE = "আপনার প্যাকেজের মেয়াদ শেষ। বিল ও প্যাকেজ পেজ থেকে পেমেন্ট করলে আবার চালু হবে।";

export function requireServedStore(store: StoreRecord) {
  if (!storeIsServed(store)) throw new HttpError(402, LOCKED_MESSAGE);
}

export type Plan = {
  id: string;
  name: string;
  priceMonthly: number;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
};

function mapPlan(row: Record<string, unknown>): Plan {
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    priceMonthly: asNumber(row.price_monthly, 0),
    description: asText(row.description),
    sortOrder: asNumber(row.sort_order, 0),
    isActive: asBoolean(row.is_active, true),
  };
}

export async function listPlans(activeOnly: boolean): Promise<Plan[]> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT id, name, price_monthly, description, sort_order, is_active FROM plans
     WHERE ($1::boolean = false OR is_active)
     ORDER BY sort_order ASC, price_monthly ASC, created_at ASC`,
    [activeOnly],
  );
  return (Array.isArray(rows) ? rows : []).map((row) => mapPlan(row as Record<string, unknown>));
}

export async function findPlan(id: string): Promise<Plan | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const sql = getSql();
  const rows = await sql.query(
    `SELECT id, name, price_monthly, description, sort_order, is_active FROM plans WHERE id = $1 LIMIT 1`,
    [id],
  );
  const row = Array.isArray(rows) ? rows[0] : null;
  return row ? mapPlan(row as Record<string, unknown>) : null;
}

export async function savePlan(input: {
  id?: string;
  name: string;
  priceMonthly: number;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
}): Promise<Plan> {
  const sql = getSql();
  const rows = input.id
    ? await sql.query(
        `UPDATE plans SET name = $2, price_monthly = $3, description = $4, sort_order = $5, is_active = $6
         WHERE id = $1
         RETURNING id, name, price_monthly, description, sort_order, is_active`,
        [input.id, input.name, input.priceMonthly, input.description, input.sortOrder, input.isActive],
      )
    : await sql.query(
        `INSERT INTO plans (name, price_monthly, description, sort_order, is_active)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, name, price_monthly, description, sort_order, is_active`,
        [input.name, input.priceMonthly, input.description, input.sortOrder, input.isActive],
      );
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) throw new HttpError(404, "প্যাকেজ পাওয়া যায়নি।");
  return mapPlan(row as Record<string, unknown>);
}

export type PaymentSettings = {
  bkashNumber: string;
  nagadNumber: string;
  instructions: string;
};

const SETTING_KEYS = {
  bkashNumber: "billing_bkash_number",
  nagadNumber: "billing_nagad_number",
  instructions: "billing_instructions",
} as const;

export async function getPaymentSettings(): Promise<PaymentSettings> {
  const sql = getSql();
  const rows = await sql.query(`SELECT key, value FROM platform_settings WHERE key = ANY($1::text[])`, [
    Object.values(SETTING_KEYS),
  ]);
  const map = new Map<string, string>();
  for (const row of Array.isArray(rows) ? rows : []) {
    const r = row as Record<string, unknown>;
    map.set(String(r.key), String(r.value ?? ""));
  }
  return {
    bkashNumber: map.get(SETTING_KEYS.bkashNumber) ?? "",
    nagadNumber: map.get(SETTING_KEYS.nagadNumber) ?? "",
    instructions: map.get(SETTING_KEYS.instructions) ?? "",
  };
}

export async function savePaymentSettings(next: PaymentSettings): Promise<PaymentSettings> {
  const sql = getSql();
  for (const [field, key] of Object.entries(SETTING_KEYS) as [keyof PaymentSettings, string][]) {
    await sql.query(
      `INSERT INTO platform_settings (key, value, updated_at) VALUES ($1, $2, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [key, next[field]],
    );
  }
  return getPaymentSettings();
}

export type PaymentStatus = "pending" | "approved" | "rejected";

export type PaymentRecord = {
  id: string;
  storeId: string;
  storeName: string;
  planId: string | null;
  planName: string | null;
  amount: number;
  months: number;
  method: string;
  trxId: string | null;
  senderPhone: string | null;
  status: PaymentStatus;
  note: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

const PAYMENT_SELECT = `
  SELECT p.id, p.store_id, s.name AS store_name, p.plan_id, pl.name AS plan_name, p.amount, p.months,
         p.method, p.trx_id, p.sender_phone, p.status, p.note, p.created_at, p.reviewed_at
  FROM payments p
  JOIN stores s ON s.id = p.store_id
  LEFT JOIN plans pl ON pl.id = p.plan_id
`;

function mapPayment(row: Record<string, unknown>): PaymentRecord {
  const status = String(row.status ?? "pending");
  return {
    id: String(row.id),
    storeId: String(row.store_id),
    storeName: String(row.store_name ?? ""),
    planId: asText(row.plan_id),
    planName: asText(row.plan_name),
    amount: asNumber(row.amount, 0),
    months: asNumber(row.months, 1),
    method: String(row.method ?? ""),
    trxId: asText(row.trx_id),
    senderPhone: asText(row.sender_phone),
    status: status === "approved" || status === "rejected" ? status : "pending",
    note: asText(row.note),
    createdAt: new Date(String(row.created_at)).toISOString(),
    reviewedAt: row.reviewed_at ? new Date(String(row.reviewed_at)).toISOString() : null,
  };
}

export async function listPayments(filter: { storeId?: string; status?: PaymentStatus | null; limit?: number }) {
  const sql = getSql();
  const rows = await sql.query(
    `${PAYMENT_SELECT}
     WHERE ($1::uuid IS NULL OR p.store_id = $1::uuid)
       AND ($2::text IS NULL OR p.status = $2::text)
     ORDER BY p.created_at DESC
     LIMIT $3`,
    [filter.storeId ?? null, filter.status ?? null, Math.min(Math.max(filter.limit ?? 100, 1), 500)],
  );
  return (Array.isArray(rows) ? rows : []).map((row) => mapPayment(row as Record<string, unknown>));
}

/** A shop reports a bKash/Nagad payment; it waits for the admin to approve it. */
export async function submitPayment(
  store: StoreRecord,
  input: { planId: string; months: number; method: PaymentMethod; trxId: string; senderPhone: string },
): Promise<PaymentRecord> {
  const plan = await findPlan(input.planId);
  if (!plan || !plan.isActive) throw new HttpError(400, "প্যাকেজ বেছে নিন।");
  const sql = getSql();
  const pending = await sql.query(`SELECT COUNT(*)::int AS n FROM payments WHERE store_id = $1 AND status = 'pending'`, [
    store.id,
  ]);
  const open = asNumber((Array.isArray(pending) ? pending[0] : {})?.n as unknown, 0);
  if (open >= 3) throw new HttpError(429, "আগের পেমেন্টগুলো যাচাই হওয়া পর্যন্ত অপেক্ষা করুন।");
  try {
    const rows = await sql.query(
      `INSERT INTO payments (store_id, plan_id, amount, months, method, trx_id, sender_phone)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [store.id, plan.id, plan.priceMonthly * input.months, input.months, input.method, input.trxId, input.senderPhone],
    );
    const id = String((Array.isArray(rows) ? rows[0] : {})?.id ?? "");
    const created = await findPayment(id);
    if (!created) throw new Error("payment insert failed");
    return created;
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, "এই TrxID আগেই জমা দেওয়া হয়েছে।");
    throw error;
  }
}

export async function findPayment(id: string): Promise<PaymentRecord | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const sql = getSql();
  const rows = await sql.query(`${PAYMENT_SELECT} WHERE p.id = $1 LIMIT 1`, [id]);
  const row = Array.isArray(rows) ? rows[0] : null;
  return row ? mapPayment(row as Record<string, unknown>) : null;
}

/**
 * Approving extends the shop's paid period by the paid months, counted from today or from the
 * current end date, whichever is later, and switches the shop to the paid plan.
 */
export async function reviewPayment(id: string, action: "approve" | "reject", note: string | null) {
  const sql = getSql();
  const rows = await sql.query(
    `UPDATE payments SET status = $2, note = COALESCE($3, note), reviewed_at = now()
     WHERE id = $1 AND status = 'pending'
     RETURNING store_id, plan_id, months`,
    [id, action === "approve" ? "approved" : "rejected", note],
  );
  const row = (Array.isArray(rows) ? rows[0] : null) as Record<string, unknown> | null;
  if (!row) throw new HttpError(409, "এই পেমেন্ট আগেই যাচাই করা হয়েছে।");
  if (action === "approve") {
    await sql.query(
      `UPDATE stores
       SET paid_until = GREATEST(COALESCE(paid_until, now()), now()) + ($2::int * interval '1 month'),
           plan_id = COALESCE($3::uuid, plan_id)
       WHERE id = $1`,
      [String(row.store_id), asNumber(row.months, 1), asText(row.plan_id)],
    );
  }
  return findPayment(id);
}
