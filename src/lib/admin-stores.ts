import "server-only";

import { hashPassword, registerStore } from "@/lib/auth";
import { findPlan, GRACE_DAYS, storeAccess, type AccessState } from "@/lib/billing";
import { asBoolean, asNumber, asText, getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { findStoreById, type StoreRecord } from "@/lib/stores";

export type AdminStoreRow = {
  id: string;
  name: string;
  slug: string;
  ownerName: string;
  email: string;
  phone: string | null;
  platform: string;
  websiteUrl: string | null;
  adminNote: string | null;
  planId: string | null;
  planName: string | null;
  planPrice: number;
  paidUntil: string | null;
  suspended: boolean;
  access: AccessState;
  leads30d: number;
  recovered30d: number;
  lastLeadAt: string | null;
  checkoutDown: boolean;
  smsReady: boolean;
  pendingPayments: number;
  createdAt: string;
};

function iso(value: unknown): string | null {
  return value ? new Date(String(value)).toISOString() : null;
}

export async function listAdminStores(query: string): Promise<AdminStoreRow[]> {
  const sql = getSql();
  const q = query.trim().slice(0, 80);
  const rows = await sql.query(
    `SELECT s.id, s.name, s.slug, s.owner_name, s.email, s.phone, s.platform, s.website_url, s.admin_note,
            s.plan_id, pl.name AS plan_name, COALESCE(pl.price_monthly, 0) AS plan_price,
            s.paid_until, s.suspended, s.created_at, s.checkout_alert_open, s.sms_provider, s.sms_api_key IS NOT NULL AS has_sms_key,
            (SELECT COUNT(*) FROM leads l WHERE l.store_id = s.id AND l.created_at >= now() - interval '30 days')::int AS leads_30d,
            (SELECT COUNT(*) FROM leads l WHERE l.store_id = s.id AND l.status = 'recovered' AND l.created_at >= now() - interval '30 days')::int AS recovered_30d,
            (SELECT MAX(created_at) FROM leads l WHERE l.store_id = s.id) AS last_lead_at,
            (SELECT COUNT(*) FROM payments p WHERE p.store_id = s.id AND p.status = 'pending')::int AS pending_payments
     FROM stores s
     LEFT JOIN plans pl ON pl.id = s.plan_id
     WHERE ($1 = '' OR s.name ILIKE '%' || $1 || '%' OR s.email ILIKE '%' || $1 || '%'
            OR COALESCE(s.phone, '') ILIKE '%' || $1 || '%' OR COALESCE(s.website_url, '') ILIKE '%' || $1 || '%')
     ORDER BY s.created_at DESC
     LIMIT 500`,
    [q],
  );
  return (Array.isArray(rows) ? rows : []).map((row) => {
    const r = row as Record<string, unknown>;
    const paidUntil = iso(r.paid_until);
    const suspended = asBoolean(r.suspended, false);
    return {
      id: String(r.id),
      name: String(r.name ?? ""),
      slug: String(r.slug ?? ""),
      ownerName: String(r.owner_name ?? ""),
      email: String(r.email ?? ""),
      phone: asText(r.phone),
      platform: String(r.platform ?? "custom"),
      websiteUrl: asText(r.website_url),
      adminNote: asText(r.admin_note),
      planId: asText(r.plan_id),
      planName: asText(r.plan_name),
      planPrice: asNumber(r.plan_price, 0),
      paidUntil,
      suspended,
      access: storeAccess({ paidUntil, suspended }).state,
      leads30d: asNumber(r.leads_30d, 0),
      recovered30d: asNumber(r.recovered_30d, 0),
      lastLeadAt: iso(r.last_lead_at),
      checkoutDown: asBoolean(r.checkout_alert_open, false),
      smsReady: String(r.sms_provider ?? "none") !== "none" && asBoolean(r.has_sms_key, false),
      pendingPayments: asNumber(r.pending_payments, 0),
      createdAt: iso(r.created_at) ?? "",
    };
  });
}

export function cleanWebsiteUrl(raw: string | null): string | null {
  if (!raw) return null;
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("bad");
    return url.toString();
  } catch {
    throw new HttpError(400, "ওয়েবসাইটের সঠিক লিংক দিন।");
  }
}

export async function createStoreByAdmin(input: {
  storeName: string;
  ownerName: string;
  email: string;
  password: string;
  phone: string | null;
  platform: string;
  websiteUrl: string | null;
  planId: string | null;
  freeMonths: number;
}): Promise<StoreRecord> {
  if (input.planId && !(await findPlan(input.planId))) throw new HttpError(400, "প্যাকেজ পাওয়া যায়নি।");
  const store = await registerStore(input);
  const sql = getSql();
  await sql.query(
    `UPDATE stores
     SET website_url = $2,
         plan_id = $3,
         paid_until = CASE WHEN $4::int > 0 THEN now() + ($4::int * interval '1 month') ELSE NULL END
     WHERE id = $1`,
    [store.id, input.websiteUrl, input.planId, input.freeMonths],
  );
  const updated = await findStoreById(store.id);
  if (!updated) throw new HttpError(500, "দোকান তৈরি হয়েছে, কিন্তু পড়া যায়নি।");
  return updated;
}

export type AdminStorePatch = {
  name?: string;
  ownerName?: string;
  email?: string;
  phone?: string | null;
  websiteUrl?: string | null;
  adminNote?: string | null;
  planId?: string | null;
  paidUntil?: string | null;
  extendMonths?: number;
  suspended?: boolean;
  password?: string;
};

export async function updateStoreByAdmin(id: string, patch: AdminStorePatch) {
  const sets: string[] = [];
  const values: unknown[] = [id];
  const add = (column: string, value: unknown, cast = "") => {
    values.push(value);
    sets.push(`${column} = $${values.length}${cast}`);
  };
  if (patch.name !== undefined) add("name", patch.name);
  if (patch.ownerName !== undefined) add("owner_name", patch.ownerName);
  if (patch.email !== undefined) add("email", patch.email);
  if (patch.phone !== undefined) add("phone", patch.phone);
  if (patch.websiteUrl !== undefined) add("website_url", patch.websiteUrl);
  if (patch.adminNote !== undefined) add("admin_note", patch.adminNote);
  if (patch.planId !== undefined) {
    if (patch.planId && !(await findPlan(patch.planId))) throw new HttpError(400, "প্যাকেজ পাওয়া যায়নি।");
    add("plan_id", patch.planId, "::uuid");
  }
  if (patch.paidUntil !== undefined) add("paid_until", patch.paidUntil, "::timestamptz");
  if (patch.extendMonths) {
    values.push(patch.extendMonths);
    sets.push(`paid_until = GREATEST(COALESCE(paid_until, now()), now()) + ($${values.length}::int * interval '1 month')`);
  }
  if (patch.suspended !== undefined) add("suspended", patch.suspended);
  if (patch.password) add("password_hash", hashPassword(patch.password));
  if (sets.length === 0) return findStoreById(id);
  const sql = getSql();
  const rows = await sql.query(`UPDATE stores SET ${sets.join(", ")} WHERE id = $1 RETURNING id`, values);
  if (!Array.isArray(rows) || rows.length === 0) throw new HttpError(404, "দোকান পাওয়া যায়নি।");
  if (patch.password || patch.suspended === true) {
    // Sign the shop out everywhere after a password reset or suspension.
    await sql.query(`DELETE FROM sessions WHERE store_id = $1`, [id]);
  }
  return findStoreById(id);
}

export type AdminOverview = {
  stores: number;
  active: number;
  grace: number;
  locked: number;
  suspended: number;
  monthlyRevenue: number;
  pendingPayments: number;
  pendingAmount: number;
  collected30d: number;
  leads30d: number;
  recoveredValue30d: number;
  demoRequests7d: number;
};

export async function adminOverview(): Promise<AdminOverview> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT
       (SELECT COUNT(*) FROM stores)::int AS stores,
       (SELECT COUNT(*) FROM stores WHERE NOT suspended AND paid_until > now())::int AS active,
       (SELECT COUNT(*) FROM stores WHERE NOT suspended AND paid_until <= now() AND paid_until > now() - interval '${GRACE_DAYS} days')::int AS grace,
       (SELECT COUNT(*) FROM stores WHERE NOT suspended AND (paid_until IS NULL OR paid_until <= now() - interval '${GRACE_DAYS} days'))::int AS locked,
       (SELECT COUNT(*) FROM stores WHERE suspended)::int AS suspended,
       (SELECT COALESCE(SUM(pl.price_monthly), 0) FROM stores s JOIN plans pl ON pl.id = s.plan_id
          WHERE NOT s.suspended AND s.paid_until > now())::int AS monthly_revenue,
       (SELECT COUNT(*) FROM payments WHERE status = 'pending')::int AS pending_payments,
       (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE status = 'pending')::int AS pending_amount,
       (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE status = 'approved' AND reviewed_at >= now() - interval '30 days')::int AS collected_30d,
       (SELECT COUNT(*) FROM leads WHERE created_at >= now() - interval '30 days' AND source IS DISTINCT FROM 'test')::int AS leads_30d,
       (SELECT COALESCE(SUM(cart_value), 0) FROM leads WHERE status = 'recovered' AND created_at >= now() - interval '30 days')::int AS recovered_30d,
       (SELECT COUNT(*) FROM demo_requests WHERE created_at >= now() - interval '7 days')::int AS demo_7d`,
  );
  const r = (Array.isArray(rows) ? rows[0] : {}) as Record<string, unknown>;
  return {
    stores: asNumber(r.stores, 0),
    active: asNumber(r.active, 0),
    grace: asNumber(r.grace, 0),
    locked: asNumber(r.locked, 0),
    suspended: asNumber(r.suspended, 0),
    monthlyRevenue: asNumber(r.monthly_revenue, 0),
    pendingPayments: asNumber(r.pending_payments, 0),
    pendingAmount: asNumber(r.pending_amount, 0),
    collected30d: asNumber(r.collected_30d, 0),
    leads30d: asNumber(r.leads_30d, 0),
    recoveredValue30d: asNumber(r.recovered_30d, 0),
    demoRequests7d: asNumber(r.demo_7d, 0),
  };
}

export type DemoRequestRow = {
  id: string;
  name: string;
  storeLink: string;
  dailyOrders: number;
  whatsapp: string;
  createdAt: string;
};

export async function listDemoRequests(): Promise<DemoRequestRow[]> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT id, name, store_link, daily_orders, whatsapp, created_at FROM demo_requests ORDER BY created_at DESC LIMIT 100`,
  );
  return (Array.isArray(rows) ? rows : []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: String(r.id),
      name: String(r.name ?? ""),
      storeLink: String(r.store_link ?? ""),
      dailyOrders: asNumber(r.daily_orders, 0),
      whatsapp: String(r.whatsapp ?? ""),
      createdAt: iso(r.created_at) ?? "",
    };
  });
}
