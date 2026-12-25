import "server-only";

import type { AdInfo } from "@/lib/ad-info";
import { sendSiteEvent } from "@/lib/site-pixel";
import { countPromoUse, findUsablePromo, promoDiscount } from "@/lib/promo";
import { asBoolean, asNumber, asText, getSql, isUniqueViolation } from "@/lib/db";
import { HttpError } from "@/lib/http";
import type { StoreRecord } from "@/lib/stores";

/** Days a shop keeps working after its paid period ends. */
export const GRACE_DAYS = 2;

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

export const UPGRADE_MESSAGE = "এই ফিচারটি আপনার প্যাকেজে নেই। বিল ও প্যাকেজ পেজ থেকে আপগ্রেড করুন।";

export function requireServedStore(store: StoreRecord) {
  if (!storeIsServed(store)) throw new HttpError(402, LOCKED_MESSAGE);
}

/** Months charged when paying for a number of months: a full year costs 10 months. */
export function billableMonths(months: number): number {
  return months >= 12 ? months - 2 : months;
}

/** Length of the free trial a self-signed-up shop gets. */
export const TRIAL_DAYS = 14;

export const PLAN_FEATURES = ["followup", "checkout_monitor", "loss_report", "telegram_reports", "campaigns", "team", "custom_domain", "multi_shop", "fb_capi"] as const;
export type PlanFeature = (typeof PLAN_FEATURES)[number];

export type Plan = {
  id: string;
  name: string;
  priceMonthly: number;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  isTrial: boolean;
  isPopular: boolean;
  /** Leads per month that get SMS and automation; null means unlimited. */
  leadLimit: number | null;
  courierChecksDay: number;
  features: PlanFeature[];
};

const PLAN_COLUMNS =
  "id, name, price_monthly, description, sort_order, is_active, is_trial, is_popular, lead_limit, courier_checks_day, features";

function mapPlan(row: Record<string, unknown>): Plan {
  const rawFeatures = Array.isArray(row.features) ? row.features.map(String) : [];
  const limit = row.lead_limit === null || row.lead_limit === undefined ? null : asNumber(row.lead_limit, 0);
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    priceMonthly: asNumber(row.price_monthly, 0),
    description: asText(row.description),
    sortOrder: asNumber(row.sort_order, 0),
    isActive: asBoolean(row.is_active, true),
    isTrial: asBoolean(row.is_trial, false),
    isPopular: asBoolean(row.is_popular, false),
    leadLimit: limit,
    courierChecksDay: asNumber(row.courier_checks_day, 10),
    features: PLAN_FEATURES.filter((feature) => rawFeatures.includes(feature)),
  };
}

/** What a shop without a plan (set up by hand before plans existed) gets: everything, default courier quota. */
export const NO_PLAN_LIMITS = {
  leadLimit: null as number | null,
  courierChecksDay: 10,
  features: [...PLAN_FEATURES] as PlanFeature[],
  isTrial: false,
};

export type PlanLimits = typeof NO_PLAN_LIMITS;

export async function storePlanLimits(store: Pick<StoreRecord, "planId">): Promise<PlanLimits & { plan: Plan | null }> {
  const plan = store.planId ? await findPlan(store.planId) : null;
  if (!plan) return { ...NO_PLAN_LIMITS, plan: null };
  return {
    leadLimit: plan.leadLimit,
    courierChecksDay: plan.courierChecksDay,
    features: plan.features,
    isTrial: plan.isTrial,
    plan,
  };
}

export function hasFeature(limits: Pick<PlanLimits, "features">, feature: PlanFeature): boolean {
  return limits.features.includes(feature);
}

/** Join that brings the store's plan in as "pl" (alias is the stores table alias). */
export function planJoinSql(storeAlias: string): string {
  return `LEFT JOIN plans pl ON pl.id = ${storeAlias}.plan_id`;
}

/** SQL condition: the store's plan (joined as "pl") includes the feature; no plan means all features. */
export function planFeatureSql(feature: PlanFeature): string {
  return `(pl.id IS NULL OR '${feature}' = ANY(pl.features))`;
}

/** SQL condition without a join: the store (by alias) has the feature on its plan, or has no plan. */
export function storeFeatureSql(storeAlias: string, feature: PlanFeature): string {
  return `(${storeAlias}.plan_id IS NULL OR EXISTS (
    SELECT 1 FROM plans pf WHERE pf.id = ${storeAlias}.plan_id AND '${feature}' = ANY(pf.features)))`;
}

/** Start of the period a lead limit counts in: sign-up for the trial, else the calendar month in Dhaka. */
function periodStartSql(storeAlias: string): string {
  return `(CASE WHEN pl.is_trial THEN ${storeAlias}.created_at
           ELSE date_trunc('month', now() AT TIME ZONE 'Asia/Dhaka') AT TIME ZONE 'Asia/Dhaka' END)`;
}

/** SQL condition: the lead is within the plan's lead limit for its period (needs "pl" joined). */
export function leadWithinLimitSql(leadAlias: string, storeAlias: string): string {
  return `(pl.lead_limit IS NULL OR (
    SELECT COUNT(*) FROM leads lx
    WHERE lx.store_id = ${leadAlias}.store_id
      AND lx.source IS DISTINCT FROM 'test'
      AND lx.created_at >= ${periodStartSql(storeAlias)}
      AND lx.created_at <= ${leadAlias}.created_at
  ) <= pl.lead_limit)`;
}

export type StoreUsage = {
  leadsUsed: number;
  leadLimit: number | null;
  periodLabel: "trial" | "month";
};

export async function storeLeadUsage(store: Pick<StoreRecord, "id" | "planId">): Promise<StoreUsage> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT COUNT(l.id)::int AS n, pl.lead_limit, COALESCE(pl.is_trial, false) AS is_trial
     FROM stores s
     ${planJoinSql("s")}
     LEFT JOIN leads l ON l.store_id = s.id
       AND l.source IS DISTINCT FROM 'test'
       AND l.created_at >= ${periodStartSql("s")}
     WHERE s.id = $1
     GROUP BY pl.lead_limit, pl.is_trial`,
    [store.id],
  );
  const row = (Array.isArray(rows) ? rows[0] : null) as Record<string, unknown> | null;
  return {
    leadsUsed: asNumber(row?.n, 0),
    leadLimit: row && row.lead_limit !== null && row.lead_limit !== undefined ? asNumber(row.lead_limit, 0) : null,
    periodLabel: row && asBoolean(row.is_trial, false) ? "trial" : "month",
  };
}

export async function findTrialPlan(): Promise<Plan | null> {
  const sql = getSql();
  const rows = await sql.query(`SELECT ${PLAN_COLUMNS} FROM plans WHERE is_trial ORDER BY created_at ASC LIMIT 1`);
  const row = Array.isArray(rows) ? rows[0] : null;
  return row ? mapPlan(row as Record<string, unknown>) : null;
}

export async function listPlans(activeOnly: boolean): Promise<Plan[]> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT ${PLAN_COLUMNS} FROM plans
     WHERE ($1::boolean = false OR (is_active AND NOT is_trial))
     ORDER BY sort_order ASC, price_monthly ASC, created_at ASC`,
    [activeOnly],
  );
  return (Array.isArray(rows) ? rows : []).map((row) => mapPlan(row as Record<string, unknown>));
}

export async function findPlan(id: string): Promise<Plan | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const sql = getSql();
  const rows = await sql.query(
    `SELECT ${PLAN_COLUMNS} FROM plans WHERE id = $1 LIMIT 1`,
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
  isPopular: boolean;
  leadLimit: number | null;
  courierChecksDay: number;
  features: PlanFeature[];
}): Promise<Plan> {
  const sql = getSql();
  const values = [
    input.name,
    input.priceMonthly,
    input.description,
    input.sortOrder,
    input.isActive,
    input.isPopular,
    input.leadLimit,
    input.courierChecksDay,
    input.features,
  ];
  const rows = input.id
    ? await sql.query(
        `UPDATE plans SET name = $2, price_monthly = $3, description = $4, sort_order = $5,
           is_active = CASE WHEN is_trial THEN false ELSE $6 END, is_popular = $7, lead_limit = $8,
           courier_checks_day = $9, features = $10::text[]
         WHERE id = $1
         RETURNING ${PLAN_COLUMNS}`,
        [input.id, ...values],
      )
    : await sql.query(
        `INSERT INTO plans (name, price_monthly, description, sort_order, is_active, is_popular, lead_limit, courier_checks_day, features)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::text[])
         RETURNING ${PLAN_COLUMNS}`,
        values,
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
  promoCode: string | null;
  discount: number;
  createdAt: string;
  reviewedAt: string | null;
};

const PAYMENT_SELECT = `
  SELECT p.id, p.store_id, s.name AS store_name, p.plan_id, pl.name AS plan_name, p.amount, p.months,
         p.method, p.trx_id, p.sender_phone, p.status, p.note, p.promo_code, p.discount, p.created_at, p.reviewed_at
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
    promoCode: asText(row.promo_code),
    discount: asNumber(row.discount, 0),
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
  input: { planId: string; months: number; method: PaymentMethod; trxId: string; senderPhone: string; promoCode?: string },
): Promise<PaymentRecord> {
  const plan = await findPlan(input.planId);
  if (!plan || !plan.isActive || plan.isTrial) throw new HttpError(400, "প্যাকেজ বেছে নিন।");
  const gross = plan.priceMonthly * billableMonths(input.months);
  const promo = input.promoCode ? await findUsablePromo(input.promoCode) : null;
  const discount = promo ? promoDiscount(gross, promo.percentOff) : 0;
  const sql = getSql();
  const pending = await sql.query(`SELECT COUNT(*)::int AS n FROM payments WHERE store_id = $1 AND status = 'pending'`, [
    store.id,
  ]);
  const open = asNumber((Array.isArray(pending) ? pending[0] : {})?.n as unknown, 0);
  if (open >= 3) throw new HttpError(429, "আগের পেমেন্টগুলো যাচাই হওয়া পর্যন্ত অপেক্ষা করুন।");
  try {
    const rows = await sql.query(
      `INSERT INTO payments (store_id, plan_id, amount, months, method, trx_id, sender_phone, promo_code, discount)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      [store.id, plan.id, gross - discount, input.months, input.method, input.trxId, input.senderPhone, promo?.code ?? null, discount],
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
     RETURNING store_id, plan_id, months, promo_code`,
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
    const code = asText(row.promo_code);
    if (code) await countPromoUse(code);
    await tellPixelPaid(id);
  }
  return findPayment(id);
}

/** Our own pixel: a shop paid us (once per payment). Never throws. */
async function tellPixelPaid(paymentId: string): Promise<void> {
  try {
    const rows = (await getSql().query(
      `SELECT p.amount, p.months, s.id AS store_id, s.phone, s.email, s.signup_ad
       FROM payments p JOIN stores s ON s.id = p.store_id WHERE p.id = $1`,
      [paymentId],
    )) as Record<string, unknown>[];
    const r = rows[0];
    if (!r) return;
    await sendSiteEvent("Purchase", `pay-${paymentId}`, {
      phone: asText(r.phone),
      email: asText(r.email),
      externalId: String(r.store_id),
      ad: (r.signup_ad as AdInfo | null) ?? null,
    }, { value: asNumber(r.amount, 0), content_type: "subscription", num_items: asNumber(r.months, 1) });
  } catch (error) {
    console.error("pixel paid", error);
  }
}

/** Reads the limit and feature fields of a plan form; fields left out keep the current value. */
export function planLimitInput(
  body: Record<string, unknown>,
  current?: Pick<Plan, "isPopular" | "leadLimit" | "courierChecksDay" | "features">,
) {
  const num = (value: unknown, fallback: number, max: number) => {
    const n = typeof value === "number" ? value : Number(String(value ?? "").trim());
    return Number.isFinite(n) ? Math.min(Math.max(Math.round(n), 0), max) : fallback;
  };
  const leadLimit =
    "leadLimit" in body
      ? body.leadLimit === null || String(body.leadLimit ?? "").trim() === ""
        ? null
        : num(body.leadLimit, 0, 10_000_000)
      : (current?.leadLimit ?? null);
  const features =
    "features" in body && Array.isArray(body.features)
      ? PLAN_FEATURES.filter((feature) => (body.features as unknown[]).map(String).includes(feature))
      : (current?.features ?? [...PLAN_FEATURES]);
  return {
    isPopular: "isPopular" in body ? body.isPopular === true : (current?.isPopular ?? false),
    leadLimit,
    courierChecksDay: "courierChecksDay" in body ? num(body.courierChecksDay, 10, 100_000) : (current?.courierChecksDay ?? 10),
    features,
  };
}

/**
 * Gives a newly signed-up shop the free trial, once per phone number: a phone that already had a
 * trial, or belongs to a shop that has paid, gets none (the shop then picks a plan to start).
 */
export async function startTrialIfEligible(store: Pick<StoreRecord, "id" | "phone">): Promise<boolean> {
  if (!store.phone) return false;
  const trial = await findTrialPlan();
  if (!trial) return false;
  const sql = getSql();
  const rows = await sql.query(
    `UPDATE stores SET plan_id = $2, paid_until = now() + ($3::int * interval '1 day'), trial_used = true
     WHERE id = $1
       AND NOT EXISTS (
         SELECT 1 FROM stores o
         WHERE o.id <> $1 AND o.phone = $4 AND (o.trial_used OR o.paid_until IS NOT NULL)
       )
     RETURNING id`,
    [store.id, trial.id, TRIAL_DAYS, store.phone],
  );
  return Array.isArray(rows) && rows.length > 0;
}
