import "server-only";

import { rememberLeadIp } from "@/lib/buyer-ip";
import { asNumber, asObject, asText, getSql } from "@/lib/db";
import { announceNewLead } from "@/lib/push";
import { sendConfirmSms } from "@/lib/buyer-reply";
import { autoAssignLead } from "@/lib/team";
import {
  HOUR_BUCKETS,
  WEEKDAYS,
  activityDayKey,
  buildDailyActivity,
  dhakaTodayKey,
  emptyPeakGrid,
} from "@/lib/overview-series";
import { evaluateOrderRisk, type RiskEvaluation } from "@/lib/risk-engine";
import type { StoreRecord } from "@/lib/stores";
import type { DailyActivityPoint, Funnel30d, PeakHours } from "@/lib/view-types";

/** "closed": the owner set it aside (a test, a customer who said no). Hidden from "All", gets no SMS. */
/** Courier statuses where the rider couldn't deliver yet (kept in step with parcel-notify). */
export const DELIVERY_ISSUE_IN = "('hold', 'cancelled_approval_pending', 'unknown_approval_pending', 'unknown', 'exceptional')";

export const LEAD_STATUSES = ["incomplete", "recovered", "ordered", "blocked", "closed"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

/**
 * When an open checkout turns into an order: "recovered" only if we actually helped (an SMS or
 * WhatsApp/call went out, or the customer came back after 30+ minutes). A customer who simply
 * finished checking out a minute later is a normal "ordered" sale, so recovery numbers stay honest.
 */
export const PLACED_STATUS_SQL = `CASE
  WHEN sms_sent_at IS NOT NULL OR followup_sent_at IS NOT NULL OR call_status <> 'pending'
    OR created_at < now() - interval '30 minutes'
  THEN 'recovered' ELSE 'ordered' END`;

/** WooCommerce statuses that mean the order will not ship. */
const CANCELLED_EXTERNAL = `('cancelled', 'refunded', 'failed', 'trash')`;
/** SQL: this order was not cancelled/refunded on the shop's site, and the courier didn't return it. */
const NOT_CANCELLED_SQL = `COALESCE(external_status, '') NOT IN ${CANCELLED_EXTERNAL} AND courier_status IS DISTINCT FROM 'cancelled'`;

export const CALL_STATUSES = ["pending", "no_answer", "callback", "confirmed", "fake"] as const;
export type CallStatus = (typeof CALL_STATUSES)[number];

export type LeadRecord = {
  id: string;
  storeId: string;
  source: string | null;
  customerName: string | null;
  phoneRaw: string | null;
  phoneNormalized: string | null;
  address: string | null;
  district: string | null;
  isDhaka: boolean;
  productSummary: string | null;
  cartValue: number;
  status: string;
  riskScore: number;
  riskLevel: string;
  courierSummary: Record<string, unknown>;
  codDecision: string;
  advanceRequired: number;
  advanceTrxId: string | null;
  smsStatus: string;
  smsSentAt: string | null;
  externalOrderId: string | null;
  externalStatus: string | null;
  callStatus: string;
  callNote: string | null;
  calledAt: string | null;
  callTries: number;
  callbackAt: string | null;
  cartItems: CartItem[];
  shippingCost: number;
  wcOrderState: string | null;
  wcOrderNumber: string | null;
  wcOrderError: string | null;
  courierProvider: string | null;
  courierConsignmentId: string | null;
  courierTrackingCode: string | null;
  trackToken: string | null;
  courierStatus: string | null;
  /** Steadfast only, for a parcel that didn't fully arrive: how far back it has got (e.g. cancelled_return_received). */
  courierReturnStatus: string | null;
  courierCod: number | null;
  /** The courier's charge for this parcel, when known (from the courier or typed by the shop). */
  courierCharge: number | null;
  /** What the shop paid its supplier for this order, if it wrote it down. */
  supplierCost: number | null;
  otpVerified: boolean;
  /** The order came through a VPN or proxy (only checked when the shop turned it on). */
  fromVpn: boolean;
  /** The buyer's IP is known (hashed), so it can be blocked too. */
  hasIp: boolean;
  /** What the buyer answered by SMS link or on the tracking page (see buyer-reply.ts). */
  buyerReply: string | null;
  buyerReplyNote: string | null;
  buyerReplyAt: string | null;
  courierError: string | null;
  /** Separate visits to checkout with this number (updates within 10 minutes count as one). */
  attemptCount: number;
  /** The team member this order is given to, if any. */
  assignedMemberId: string | null;
  /** Earlier orders from the same number at this shop (only filled by the leads list). */
  priorOrders: number;
  createdAt: string;
  updatedAt: string;
};

export type CartItem = { productId: number; variationId: number; qty: number; name: string; price: number };

/** Cart lines from the plugin (or the database), cleaned: at most 30, each with a real product id. */
export function readCartItems(value: unknown): CartItem[] {
  const list = Array.isArray(value) ? value : [];
  const items: CartItem[] = [];
  for (const raw of list.slice(0, 30)) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    const productId = Math.trunc(Number(row.productId ?? row.id));
    const variationId = Math.trunc(Number(row.variationId ?? row.variation ?? 0)) || 0;
    const qty = Math.trunc(Number(row.qty ?? row.quantity ?? 1));
    if (!(productId > 0) || !(qty > 0) || qty > 999) continue;
    const price = Number(row.price ?? 0);
    items.push({
      productId,
      variationId: variationId > 0 ? variationId : 0,
      qty,
      name: String(row.name ?? "").slice(0, 200),
      price: Number.isFinite(price) && price >= 0 ? Math.round(price) : 0,
    });
  }
  return items;
}

export function mapLead(row: Record<string, unknown>): LeadRecord {
  return {
    id: String(row.id),
    storeId: String(row.store_id),
    source: asText(row.source),
    customerName: asText(row.customer_name),
    phoneRaw: asText(row.phone_raw),
    phoneNormalized: asText(row.phone_normalized),
    address: asText(row.address),
    district: asText(row.district),
    isDhaka: row.is_dhaka !== false,
    productSummary: asText(row.product_summary),
    cartValue: asNumber(row.cart_value, 0),
    status: String(row.status ?? "incomplete"),
    riskScore: asNumber(row.risk_score, 50),
    riskLevel: String(row.risk_level ?? "medium"),
    courierSummary: asObject(row.courier_summary),
    codDecision: String(row.cod_decision ?? "full_cod"),
    advanceRequired: asNumber(row.advance_required, 0),
    advanceTrxId: asText(row.advance_trx_id),
    smsStatus: String(row.sms_status ?? "pending"),
    smsSentAt: row.sms_sent_at ? String(row.sms_sent_at) : null,
    externalOrderId: asText(row.external_order_id),
    externalStatus: asText(row.external_status),
    callStatus: String(row.call_status ?? "pending"),
    callNote: asText(row.call_note),
    calledAt: row.called_at ? new Date(String(row.called_at)).toISOString() : null,
    callTries: asNumber(row.call_tries, 0),
    callbackAt: row.callback_at ? new Date(String(row.callback_at)).toISOString() : null,
    cartItems: readCartItems(row.cart_items),
    shippingCost: asNumber(row.shipping_cost, 0),
    wcOrderState: asText(row.wc_order_state),
    wcOrderNumber: asText(row.wc_order_number),
    wcOrderError: asText(row.wc_order_error),
    courierProvider: asText(row.courier_provider),
    courierConsignmentId: asText(row.courier_consignment_id),
    courierTrackingCode: asText(row.courier_tracking_code),
    trackToken: asText(row.track_token),
    courierStatus: asText(row.courier_status),
    courierReturnStatus: asText(row.courier_return_status),
    courierCod: row.courier_cod === null || row.courier_cod === undefined ? null : asNumber(row.courier_cod, 0),
    courierCharge: row.courier_charge === null || row.courier_charge === undefined ? null : asNumber(row.courier_charge, 0),
    supplierCost: row.supplier_cost === null || row.supplier_cost === undefined ? null : asNumber(row.supplier_cost, 0),
    otpVerified: row.otp_verified === true,
    fromVpn: row.from_vpn === true,
    hasIp: row.has_ip === true,
    buyerReply: (row.buyer_reply as string | null) ?? null,
    buyerReplyNote: (row.buyer_reply_note as string | null) ?? null,
    buyerReplyAt: row.buyer_reply_at ? new Date(String(row.buyer_reply_at)).toISOString() : null,
    courierError: asText(row.courier_error),
    attemptCount: asNumber(row.attempt_count, 1),
    assignedMemberId: row.assigned_member_id ? String(row.assigned_member_id) : null,
    priorOrders: asNumber(row.prior_orders, 0),
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
  };
}

function leadFrom(rows: unknown): LeadRecord | null {
  const list = Array.isArray(rows) ? rows : [];
  const first = list[0];
  if (!first || typeof first !== "object") return null;
  return mapLead(first as Record<string, unknown>);
}

/** Calls made to this buyer; a lead from before the count started shows 1 once it has a call status. */
const CALL_TRIES_SQL = `GREATEST(call_tries, CASE WHEN call_status <> 'pending' THEN 1 ELSE 0 END)`;

const LEAD_RETURNING = `
  id, store_id, source, customer_name, phone_raw, phone_normalized, address, district,
  is_dhaka, product_summary, cart_value, status, risk_score, risk_level, courier_summary,
  cod_decision, advance_required, advance_trx_id, sms_status, sms_sent_at, external_order_id, external_status,
  call_status, call_note, called_at, callback_at, ${CALL_TRIES_SQL} AS call_tries, attempt_count, created_at, updated_at, assigned_member_id,
  cart_items, shipping_cost, wc_order_state, wc_order_number, wc_order_error,
  courier_provider, courier_consignment_id, courier_tracking_code, courier_status, courier_return_status, courier_cod, courier_error, track_token, otp_verified, from_vpn, (ip_hash IS NOT NULL) AS has_ip, buyer_reply, buyer_reply_note, buyer_reply_at,
  courier_charge, supplier_cost
`;

export async function findOpenTestLead(storeId: string): Promise<LeadRecord | null> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT ${LEAD_RETURNING}
     FROM leads
     WHERE store_id = $1 AND source = 'test' AND status = 'incomplete'
     ORDER BY created_at DESC
     LIMIT 1`,
    [storeId],
  );
  return leadFrom(rows);
}

export async function skipLeadSms(storeId: string, id: string): Promise<void> {
  const sql = getSql();
  await sql.query(
    `UPDATE leads
     SET sms_status = 'skipped', updated_at = now()
     WHERE store_id = $1 AND id = $2 AND source = 'test' AND sms_status IS DISTINCT FROM 'sent'`,
    [storeId, id],
  );
}

export async function findIncompleteLead(storeId: string, phone: string): Promise<LeadRecord | null> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT ${LEAD_RETURNING}
     FROM leads
     WHERE store_id = $1 AND phone_normalized = $2 AND status = 'incomplete'
     ORDER BY created_at DESC
     LIMIT 1`,
    [storeId, phone],
  );
  return leadFrom(rows);
}

/** A lead for this phone that turned into an order in the last 30 minutes, if any. */
export async function findRecentPlacedLead(storeId: string, phone: string): Promise<LeadRecord | null> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT ${LEAD_RETURNING}
     FROM leads
     WHERE store_id = $1 AND phone_normalized = $2 AND status IN ('recovered', 'ordered')
       AND updated_at >= now() - interval '30 minutes'
     ORDER BY updated_at DESC
     LIMIT 1`,
    [storeId, phone],
  );
  return leadFrom(rows);
}

export type LeadDraft = {
  source: string;
  customerName: string | null;
  phoneRaw: string;
  phoneNormalized: string;
  address: string | null;
  district: string | null;
  isDhaka: boolean;
  productSummary: string | null;
  cartValue: number;
  status: LeadStatus;
  advanceTrxId: string | null;
  externalOrderId: string | null;
  smsStatus?: string;
  cartItems?: CartItem[];
  shippingCost?: number;
};

function smsStatusFor(status: LeadStatus, explicit?: string): string {
  if (explicit) return explicit;
  return status === "incomplete" ? "pending" : "skipped";
}

export async function upsertLead(
  store: StoreRecord,
  draft: LeadDraft,
  options?: { existingId?: string; risk?: RiskEvaluation; ipHash?: string },
): Promise<{ lead: LeadRecord; risk: RiskEvaluation }> {
  const existing = options?.existingId ? null : await findIncompleteLead(store.id, draft.phoneNormalized);
  const excludeId = options?.existingId ?? existing?.id;
  const risk =
    options?.risk ??
    (await evaluateOrderRisk({
      store,
      phoneNormalized: draft.phoneNormalized,
      isDhaka: draft.isDhaka,
      excludeLeadId: excludeId,
      ipHash: options?.ipHash,
    }));
  const status: LeadStatus = risk.codDecision === "blocked" ? "blocked" : draft.status;
  const summary = JSON.stringify({
    ...risk.courier,
    duplicateWarning: risk.duplicateWarning,
  });
  const sql = getSql();
  const cartJson = draft.cartItems && draft.cartItems.length ? JSON.stringify(draft.cartItems) : null;
  const targetId = options?.existingId ?? existing?.id;
  if (targetId) {
    // An incomplete checkout that just became a real order gets its own "new order" notification.
    const before =
      status !== "incomplete"
        ? ((await sql.query(`SELECT status FROM leads WHERE id = $1 AND store_id = $2`, [targetId, store.id])) as { status: string }[])[0]
        : undefined;
    const rows = await sql.query(
      `UPDATE leads SET
         source = $2,
         customer_name = $3,
         phone_raw = $4,
         phone_normalized = $5,
         address = $6,
         district = $7,
         is_dhaka = $8,
         product_summary = $9,
         cart_value = CASE WHEN $10::int > 0 THEN $10::int ELSE cart_value END,
         status = $11,
         risk_score = $12,
         risk_level = $13,
         courier_summary = $14::jsonb,
         cod_decision = $15,
         advance_required = $16,
         advance_trx_id = $17,
         external_order_id = COALESCE($18, external_order_id),
         cart_items = COALESCE($21::jsonb, cart_items),
         shipping_cost = CASE WHEN $22::int > 0 THEN $22::int ELSE shipping_cost END,
         attempt_count = attempt_count + CASE
           WHEN $20::boolean AND updated_at < now() - interval '10 minutes' THEN 1 ELSE 0
         END,
         sms_status = CASE
           WHEN $11 = 'incomplete' THEN sms_status
           WHEN sms_status = 'pending' THEN 'skipped'
           ELSE sms_status
         END,
         shown_at = COALESCE(shown_at, CASE WHEN $11 <> 'incomplete' THEN now() END),
         updated_at = now()
       WHERE id = $1 AND store_id = $19
       RETURNING ${LEAD_RETURNING}`,
      [
        targetId,
        draft.source,
        draft.customerName,
        draft.phoneRaw,
        draft.phoneNormalized,
        draft.address,
        draft.district,
        draft.isDhaka,
        draft.productSummary,
        draft.cartValue,
        status,
        risk.riskScore,
        risk.riskLevel,
        summary,
        risk.codDecision,
        risk.advanceRequired,
        draft.advanceTrxId,
        draft.externalOrderId,
        store.id,
        !options?.existingId && status === "incomplete",
        cartJson,
        draft.shippingCost ?? 0,
      ],
    );
    const lead = leadFrom(rows);
    if (!lead) throw new Error("lead update failed");
    if (before?.status === "incomplete" && lead.status !== "incomplete") {
      announceNewLead(lead);
  if (lead.status === "ordered") void sendConfirmSms(lead.storeId, lead.id);
      if (lead.status === "ordered") void sendConfirmSms(lead.storeId, lead.id);
    }
    await rememberLeadIp(store.id, lead.id, options?.ipHash).catch(() => undefined);
    return { lead, risk };
  }

  const rows = await sql.query(
    `INSERT INTO leads (
       store_id, source, customer_name, phone_raw, phone_normalized, address, district,
       is_dhaka, product_summary, cart_value, status, risk_score, risk_level,
       courier_summary, cod_decision, advance_required, advance_trx_id, sms_status, external_order_id,
       cart_items, shipping_cost, shown_at
     ) VALUES (
       $1, $2, $3, $4, $5, $6, $7,
       $8, $9, $10, $11, $12, $13,
       $14::jsonb, $15, $16, $17, $18, $19,
       $20::jsonb, $21, CASE WHEN $2 = 'snippet' AND $11 = 'incomplete' THEN NULL ELSE now() END
     )
     RETURNING ${LEAD_RETURNING}`,
    [
      store.id,
      draft.source,
      draft.customerName,
      draft.phoneRaw,
      draft.phoneNormalized,
      draft.address,
      draft.district,
      draft.isDhaka,
      draft.productSummary,
      draft.cartValue,
      status,
      risk.riskScore,
      risk.riskLevel,
      summary,
      risk.codDecision,
      risk.advanceRequired,
      draft.advanceTrxId,
      smsStatusFor(status, draft.smsStatus),
      draft.externalOrderId,
      cartJson,
      draft.shippingCost ?? 0,
    ],
  );
  let lead = leadFrom(rows);
  if (!lead) throw new Error("lead insert failed");
  if (store.teamAutoAssign && lead.source !== "test") {
    await autoAssignLead(store.id, lead.id);
    lead = (await findLead(store.id, lead.id)) ?? lead;
  }
  if (lead.source === "snippet" && lead.status === "incomplete") {
    // The buyer may still be filling the checkout: show it (and alert) only if they haven't ordered in 10 minutes.
    scheduleQuietReveal(store.id, lead.id);
  } else {
    announceNewLead(lead);
  }
  await rememberLeadIp(store.id, lead.id, options?.ipHash).catch(() => undefined);
  return { lead, risk };
}

/**
 * assignee: a team member's id (their orders), "none" (orders given to nobody) or null (all).
 * assigneeParam is the $ number it is passed as.
 */
function leadFilterSql(assigneeParam: number): string {
  const a = `$${assigneeParam}`;
  return `store_id = $1
       AND (shown_at IS NOT NULL OR status <> 'incomplete')
       AND (${a}::text IS NULL
         OR (${a} = 'none' AND assigned_member_id IS NULL)
         OR assigned_member_id::text = ${a})
       -- A lead marked fake after a call is no longer an open (incomplete) lead.
       AND (($2::text IS NULL AND status <> 'closed') OR (status = $2 AND NOT ($2 = 'incomplete' AND call_status = 'fake'))
         OR ($2 = 'delivery_issue' AND courier_status IN ${DELIVERY_ISSUE_IN}))
       AND (
         $3::text IS NULL
         OR customer_name ILIKE '%' || $3 || '%'
         OR phone_normalized ILIKE '%' || $3 || '%'
         OR phone_raw ILIKE '%' || $3 || '%'
         OR product_summary ILIKE '%' || $3 || '%'
       )`;
}

/** How many leads in the current status/search sit in each call status, for the filter chips. */
/** Unanswered leads in the current status/search by how many times they were called: 1, 2, 3 or more. */
export async function noAnswerTries(
  storeId: string,
  status: string | null,
  query: string,
  assignee: string | null = null,
): Promise<Record<string, number>> {
  const needle = query.replace(/[%_]/g, "").trim();
  const rows = (await getSql().query(
    `SELECT LEAST(${CALL_TRIES_SQL}, 3) AS tries, count(*)::int AS n FROM leads
      WHERE call_status = 'no_answer' AND ${leadFilterSql(4)} GROUP BY 1`,
    [storeId, status, needle || null, assignee],
  )) as { tries: number; n: number }[];
  const out: Record<string, number> = {};
  for (const row of rows) out[String(row.tries)] = Number(row.n) || 0;
  return out;
}

export async function callStatusCounts(
  storeId: string,
  status: string | null,
  query: string,
  assignee: string | null = null,
): Promise<Record<string, number>> {
  const sql = getSql();
  const needle = query.replace(/[%_]/g, "").trim();
  const rows = await sql.query(
    `SELECT call_status, count(*)::int AS n FROM leads WHERE ${leadFilterSql(4)} GROUP BY call_status`,
    [storeId, status, needle || null, assignee],
  );
  const out: Record<string, number> = {};
  for (const raw of Array.isArray(rows) ? rows : []) {
    const row = raw as Record<string, unknown>;
    out[String(row.call_status)] = asNumber(row.n, 0);
  }
  return out;
}

/** Callbacks whose time has come, on leads that are still open. */
export async function closedLeadCount(storeId: string): Promise<number> {
  const rows = await getSql().query(`SELECT count(*)::int AS n FROM leads WHERE store_id = $1 AND status = 'closed'`, [storeId]);
  return Number((rows[0] as { n?: number } | undefined)?.n ?? 0);
}

export async function dueCallbackCount(storeId: string): Promise<number> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT count(*)::int AS n FROM leads
     WHERE store_id = $1 AND call_status = 'callback' AND status = 'incomplete'
       AND callback_at IS NOT NULL AND callback_at <= now()`,
    [storeId],
  );
  return asNumber((Array.isArray(rows) ? (rows[0] as Record<string, unknown>) : undefined)?.n, 0);
}

export async function listLeads(
  storeId: string,
  status: string | null,
  query: string,
  callStatus: string | null = null,
  assignee: string | null = null,
  tries: number | null = null,
): Promise<LeadRecord[]> {
  const sql = getSql();
  const needle = query.replace(/[%_]/g, "").trim();
  const rows = await sql.query(
    `SELECT ${LEAD_RETURNING},
       (SELECT count(*)::int FROM leads p
        WHERE p.store_id = leads.store_id AND p.phone_normalized = leads.phone_normalized
          AND p.id <> leads.id AND p.status IN ('ordered', 'recovered')
          AND COALESCE(p.external_status, '') NOT IN ${CANCELLED_EXTERNAL}
          AND p.courier_status IS DISTINCT FROM 'cancelled'
          AND p.source IS DISTINCT FROM 'test') AS prior_orders
     FROM leads
     WHERE ($4::text IS NULL OR call_status = $4)
       AND ${leadFilterSql(5)}
       AND ($6::int IS NULL OR (CASE WHEN $6::int >= 3 THEN ${CALL_TRIES_SQL} >= 3 ELSE ${CALL_TRIES_SQL} = $6::int END))
     ORDER BY created_at DESC
     LIMIT 100`,
    [storeId, status, needle || null, callStatus, assignee, tries],
  );
  return (Array.isArray(rows) ? rows : []).map((row) => mapLead(row as Record<string, unknown>));
}


const RISK_PENDING_SQL = `risk_level = 'high' AND call_status = 'pending' AND status NOT IN ('blocked', 'closed')
  AND COALESCE(external_status, '') NOT IN ${CANCELLED_EXTERNAL}
  AND source IS DISTINCT FROM 'test' AND created_at >= now() - interval '30 days'`;

/**
 * After the owner changes the risk threshold, re-rate recent orders nobody has called yet,
 * using the courier ratio saved with each one. Same rule as decidePartialCod.
 */
export async function rerateOpenRiskLeads(storeId: string, threshold: number): Promise<number> {
  const sql = getSql();
  const rows = await sql.query(
    `UPDATE leads SET risk_level = rated.level, updated_at = now()
     FROM (
       SELECT id,
         CASE
           WHEN (courier_summary->>'successRatio') IS NULL THEN 'medium'
           WHEN (courier_summary->>'successRatio')::numeric < $2 THEN 'high'
           WHEN (courier_summary->>'successRatio')::numeric >= 80 THEN 'low'
           ELSE 'medium'
         END AS level
       FROM leads
       WHERE store_id = $1 AND risk_level IN ('low', 'medium', 'high') AND call_status = 'pending'
         AND status <> 'blocked' AND created_at >= now() - interval '30 days'
         AND jsonb_typeof(courier_summary->'successRatio') IN ('number', 'null')
     ) AS rated
     WHERE leads.id = rated.id AND leads.risk_level <> rated.level
     RETURNING leads.id`,
    [storeId, threshold],
  );
  return Array.isArray(rows) ? rows.length : 0;
}

/** High-risk and blocked attempts from the last 30 days, newest first, for the Risk Guard tab. */
export async function listRiskyLeads(storeId: string): Promise<LeadRecord[]> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT ${LEAD_RETURNING}
     FROM leads
     WHERE store_id = $1 AND risk_level IN ('high', 'blocked') AND status <> 'closed'
       AND source IS DISTINCT FROM 'test' AND created_at >= now() - interval '30 days'
     ORDER BY (${RISK_PENDING_SQL}) DESC, created_at DESC
     LIMIT 50`,
    [storeId],
  );
  return (Array.isArray(rows) ? rows : []).map((row) => mapLead(row as Record<string, unknown>));
}

export async function findLead(storeId: string, id: string): Promise<LeadRecord | null> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT ${LEAD_RETURNING} FROM leads WHERE store_id = $1 AND id = $2 LIMIT 1`,
    [storeId, id],
  );
  return leadFrom(rows);
}

/** What "অর্ডারের তথ্য বসান" may change on a lead; a field left undefined keeps its value. */
export type LeadDetails = {
  customerName?: string | null;
  address?: string | null;
  district?: string | null;
  isDhaka?: boolean;
  productSummary?: string | null;
  cartValue?: number;
  /** Website product lines; an empty list removes them (the product was typed by hand). */
  cartItems?: CartItem[];
};

export async function updateLeadDetails(storeId: string, id: string, details: LeadDetails): Promise<LeadRecord | null> {
  const has = (key: keyof LeadDetails) => details[key] !== undefined;
  const rows = await getSql().query(
    `UPDATE leads
        SET customer_name = CASE WHEN $3::boolean THEN $4 ELSE customer_name END,
            address = CASE WHEN $5::boolean THEN $6 ELSE address END,
            district = CASE WHEN $7::boolean THEN $8 ELSE district END,
            is_dhaka = CASE WHEN $9::boolean THEN $10::boolean ELSE is_dhaka END,
            product_summary = CASE WHEN $11::boolean THEN $12 ELSE product_summary END,
            cart_value = CASE WHEN $13::boolean THEN $14::numeric ELSE cart_value END,
            cart_items = CASE WHEN $15::boolean THEN $16::jsonb ELSE cart_items END,
            updated_at = now()
      WHERE store_id = $1 AND id = $2
      RETURNING ${LEAD_RETURNING}`,
    [
      storeId,
      id,
      has("customerName"),
      details.customerName ?? null,
      has("address"),
      details.address ?? null,
      has("district"),
      details.district ?? null,
      has("isDhaka"),
      details.isDhaka ?? true,
      has("productSummary"),
      details.productSummary ?? null,
      has("cartValue"),
      details.cartValue ?? 0,
      has("cartItems"),
      details.cartItems && details.cartItems.length ? JSON.stringify(details.cartItems) : null,
    ],
  );
  return leadFrom(rows);
}

export async function updateLeadStatus(storeId: string, id: string, status: LeadStatus): Promise<LeadRecord | null> {
  const sql = getSql();
  const rows = await sql.query(
    `UPDATE leads
     SET status = $3,
         sms_status = CASE
           WHEN $3 = 'incomplete' THEN sms_status
           WHEN sms_status = 'pending' THEN 'skipped'
           ELSE sms_status
         END,
         updated_at = now()
     WHERE store_id = $1 AND id = $2
     RETURNING ${LEAD_RETURNING}`,
    [storeId, id, status],
  );
  return leadFrom(rows);
}

/** Saves what happened on the phone call. Either field may be left out to keep its value. */
export async function updateLeadCall(
  storeId: string,
  id: string,
  input: { callStatus?: CallStatus; callNote?: string | null; callbackAt?: string | null },
  memberId: string | null = null,
): Promise<LeadRecord | null> {
  const sql = getSql();
  // callback_at: set when given; cleared when the call status moves away from "callback".
  const rows = await sql.query(
    `UPDATE leads
     SET call_tries = CASE
           -- One more call: a new result, unless it only corrects the last one within 2 minutes.
           -- Pressing "ধরেনি" again always counts, as that is another call.
           WHEN $3::text IS NULL OR $3::text = 'pending' THEN call_tries
           WHEN called_at IS NULL OR called_at < now() - interval '2 minutes' OR $3::text = call_status
             THEN ${CALL_TRIES_SQL} + 1
           ELSE GREATEST(${CALL_TRIES_SQL}, 1)
         END,
         call_status = COALESCE($3, call_status),
         call_note = CASE WHEN $4::boolean THEN $5 ELSE call_note END,
         called_at = CASE WHEN $3 IS NOT NULL AND $3 <> 'pending' THEN now() ELSE called_at END,
         called_by_member_id = CASE WHEN $3 IS NOT NULL AND $3 <> 'pending' THEN $8::uuid ELSE called_by_member_id END,
         callback_at = CASE
           WHEN $6::boolean THEN $7::timestamptz
           WHEN $3 IS NOT NULL AND $3 <> 'callback' THEN NULL
           ELSE callback_at
         END,
         updated_at = now()
     WHERE store_id = $1 AND id = $2
     RETURNING ${LEAD_RETURNING}`,
    [
      storeId,
      id,
      input.callStatus ?? null,
      input.callNote !== undefined,
      input.callNote ?? null,
      input.callbackAt !== undefined,
      input.callbackAt ?? null,
      memberId,
    ],
  );
  return leadFrom(rows);
}

export async function deleteLead(storeId: string, id: string): Promise<boolean> {
  const sql = getSql();
  const rows = await sql.query(`DELETE FROM leads WHERE store_id = $1 AND id = $2 RETURNING id`, [storeId, id]);
  return Array.isArray(rows) && rows.length > 0;
}

export type OverviewStats = {
  leads: number;
  incomplete: number;
  recovered: number;
  recoveredValue: number;
  ordered: number;
  highRisk: number;
  /** High-risk orders from the last 30 days nobody has called yet: the Risk Guard badge. */
  riskPending: number;
  smsSent: number;
};

export async function overviewStats(storeId: string, days: number | null): Promise<OverviewStats> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT
       COUNT(*)::int AS leads,
       COUNT(*) FILTER (WHERE status = 'incomplete' AND call_status IS DISTINCT FROM 'fake')::int AS incomplete,
       COUNT(*) FILTER (WHERE status = 'recovered')::int AS recovered,
       COALESCE(SUM(cart_value) FILTER (WHERE status = 'recovered' AND ${NOT_CANCELLED_SQL}), 0)::int AS recovered_value,
       COUNT(*) FILTER (WHERE status = 'ordered')::int AS ordered,
       COUNT(*) FILTER (WHERE risk_level IN ('high', 'blocked') AND status <> 'closed')::int AS high_risk,
       COUNT(*) FILTER (WHERE ${RISK_PENDING_SQL})::int AS risk_pending,
       COUNT(*) FILTER (WHERE sms_status = 'sent')::int AS sms_sent
     FROM leads
     WHERE store_id = $1
       AND (shown_at IS NOT NULL OR status <> 'incomplete')
       AND ($2::int IS NULL OR created_at >= now() - make_interval(days => $2::int))`,
    [storeId, days],
  );
  const row = (Array.isArray(rows) ? rows[0] : {}) as Record<string, unknown>;
  return {
    leads: asNumber(row.leads, 0),
    incomplete: asNumber(row.incomplete, 0),
    recovered: asNumber(row.recovered, 0),
    recoveredValue: asNumber(row.recovered_value, 0),
    ordered: asNumber(row.ordered, 0),
    highRisk: asNumber(row.high_risk, 0),
    riskPending: asNumber(row.risk_pending, 0),
    smsSent: asNumber(row.sms_sent, 0),
  };
}

export async function dailyActivity(storeId: string, now = new Date()): Promise<DailyActivityPoint[]> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT
       ((created_at AT TIME ZONE 'Asia/Dhaka')::date) AS activity_day,
       COUNT(*)::int AS count
     FROM leads
     WHERE store_id = $1
       AND (created_at AT TIME ZONE 'Asia/Dhaka')::date
         >= ((now() AT TIME ZONE 'Asia/Dhaka')::date - 6)
     GROUP BY 1`,
    [storeId],
  );
  const counts = new Map<string, number>();
  for (const row of Array.isArray(rows) ? rows : []) {
    const record = row as Record<string, unknown>;
    const key = activityDayKey(record.activity_day);
    if (key) counts.set(key, asNumber(record.count, 0));
  }
  return buildDailyActivity(dhakaTodayKey(now), counts);
}

export async function funnel30d(storeId: string): Promise<Funnel30d> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT
       COUNT(*)::int AS total_leads,
       COUNT(*) FILTER (WHERE sms_status = 'sent' OR status IN ('recovered', 'ordered'))::int AS contacted_or_sms,
       COUNT(*) FILTER (WHERE status = 'recovered')::int AS recovered,
       COUNT(*) FILTER (WHERE status = 'ordered')::int AS ordered,
       COUNT(*) FILTER (WHERE status = 'blocked')::int AS blocked
     FROM leads
     WHERE store_id = $1
       AND created_at >= now() - interval '30 days'`,
    [storeId],
  );
  const row = (Array.isArray(rows) ? rows[0] : {}) as Record<string, unknown>;
  return {
    totalLeads: asNumber(row.total_leads, 0),
    contactedOrSms: asNumber(row.contacted_or_sms, 0),
    recovered: asNumber(row.recovered, 0),
    ordered: asNumber(row.ordered, 0),
    blocked: asNumber(row.blocked, 0),
  };
}

export async function peakHours(storeId: string): Promise<PeakHours> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT
       EXTRACT(DOW FROM (created_at AT TIME ZONE 'Asia/Dhaka'))::int AS dow,
       FLOOR(EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Dhaka')) / 4)::int AS bucket,
       COUNT(*)::int AS count
     FROM leads
     WHERE store_id = $1
       AND created_at >= now() - interval '30 days'
     GROUP BY 1, 2`,
    [storeId],
  );
  const grid = emptyPeakGrid();
  for (const row of Array.isArray(rows) ? rows : []) {
    const record = row as Record<string, unknown>;
    const dow = asNumber(record.dow, -1);
    const bucket = asNumber(record.bucket, -1);
    const count = Math.max(0, asNumber(record.count, 0));
    const dayRow = grid[dow];
    if (dayRow && bucket >= 0 && bucket < dayRow.length) dayRow[bucket] = count;
  }
  return { days: [...WEEKDAYS], buckets: [...HOUR_BUCKETS], grid };
}

export async function markRecoveredByPhone(store: StoreRecord, input: {
  phoneRaw: string;
  phoneNormalized: string;
  externalOrderId: string | null;
  cartValue: number | null;
}): Promise<{ updated: number; created: boolean }> {
  const sql = getSql();
  const rows = await sql.query(
    `UPDATE leads
     SET status = ${PLACED_STATUS_SQL},
         external_order_id = COALESCE($3, external_order_id),
         cart_value = CASE WHEN $4::int IS NULL THEN cart_value ELSE $4::int END,
         sms_status = CASE WHEN sms_status = 'pending' THEN 'skipped' ELSE sms_status END,
         updated_at = now()
     WHERE store_id = $1
       AND phone_normalized = $2
       AND status = 'incomplete'
       AND created_at >= now() - interval '7 days'
     RETURNING id`,
    [store.id, input.phoneNormalized, input.externalOrderId, input.cartValue],
  );
  const updated = Array.isArray(rows) ? rows.length : 0;
  if (updated > 0) {
    await revealQuietLeads(store.id).catch(() => 0);
    return { updated, created: false };
  }
  await upsertLead(store, {
    source: "webhook",
    customerName: null,
    phoneRaw: input.phoneRaw,
    phoneNormalized: input.phoneNormalized,
    address: null,
    district: null,
    isDhaka: true,
    productSummary: null,
    cartValue: input.cartValue ?? 0,
    status: "ordered",
    advanceTrxId: null,
    externalOrderId: input.externalOrderId,
  });
  return { updated: 0, created: true };
}

export type LossBreakdown = {
  abandonedCount: number;
  abandonedValue: number;
  abandonedUnpriced: number;
  recoveredValue: number;
  duplicateCount: number;
  /** Leads the shop marked fake after calling. */
  fakeCount?: number;
  blockedCount: number;
  highRiskCodCount: number;
  avgReturnCost: number;
};

/** Where the last 30 days' money went: unfinished checkouts, fake/duplicate orders, risky full-COD orders. */
export async function lossBreakdown30d(storeId: string, avgReturnCost: number): Promise<LossBreakdown> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT
       -- A lead the shop marked fake after a call is not a lost sale: it moves to the fake row.
       COUNT(*) FILTER (WHERE status = 'incomplete' AND call_status IS DISTINCT FROM 'fake')::int AS abandoned_count,
       COALESCE(SUM(cart_value) FILTER (WHERE status = 'incomplete' AND call_status IS DISTINCT FROM 'fake'), 0)::int AS abandoned_value,
       COUNT(*) FILTER (WHERE status = 'incomplete' AND call_status IS DISTINCT FROM 'fake' AND cart_value <= 0)::int AS abandoned_unpriced,
       COUNT(*) FILTER (WHERE status <> 'blocked' AND call_status = 'fake')::int AS fake_count,
       COALESCE(SUM(cart_value) FILTER (WHERE status = 'recovered' AND ${NOT_CANCELLED_SQL}), 0)::int AS recovered_value,
       COUNT(*) FILTER (
         WHERE status <> 'blocked' AND call_status IS DISTINCT FROM 'fake' AND COALESCE((courier_summary->>'duplicateWarning')::boolean, false)
       )::int AS duplicate_count,
       COUNT(*) FILTER (WHERE status = 'blocked')::int AS blocked_count,
       COUNT(*) FILTER (WHERE status <> 'blocked' AND risk_level = 'high' AND cod_decision = 'full_cod')::int AS high_risk_cod
     FROM leads
     WHERE store_id = $1
       AND source IS DISTINCT FROM 'test'
       AND created_at >= now() - interval '30 days'`,
    [storeId],
  );
  const row = (Array.isArray(rows) ? rows[0] : {}) as Record<string, unknown>;
  return {
    abandonedCount: asNumber(row.abandoned_count, 0),
    abandonedValue: asNumber(row.abandoned_value, 0),
    abandonedUnpriced: asNumber(row.abandoned_unpriced, 0),
    recoveredValue: asNumber(row.recovered_value, 0),
    duplicateCount: asNumber(row.duplicate_count, 0),
    fakeCount: asNumber(row.fake_count, 0),
    blockedCount: asNumber(row.blocked_count, 0),
    highRiskCodCount: asNumber(row.high_risk_cod, 0),
    avgReturnCost: Math.max(0, avgReturnCost),
  };
}

export type CustomerHistory = {
  phone: string;
  name: string | null;
  leads: LeadRecord[];
  stats: { total: number; ordered: number; incomplete: number; blocked: number; orderedValue: number };
  blacklisted: boolean;
  blacklistReason: string | null;
  smsCampaigns: { kind: string; createdAt: string }[];
};

/** Everything this shop knows about one phone number. */
export async function customerHistory(storeId: string, phone: string): Promise<CustomerHistory> {
  const sql = getSql();
  const [leadRows, blackRows, campaignRows] = await Promise.all([
    sql.query(
      `SELECT ${LEAD_RETURNING} FROM leads
       WHERE store_id = $1 AND phone_normalized = $2 AND source IS DISTINCT FROM 'test'
       ORDER BY created_at DESC LIMIT 50`,
      [storeId, phone],
    ),
    sql.query(`SELECT reason FROM blacklist WHERE store_id = $1 AND phone_normalized = $2 LIMIT 1`, [storeId, phone]),
    sql.query(
      `SELECT kind, created_at FROM campaign_sends
       WHERE store_id = $1 AND phone_normalized = $2 AND status = 'sent'
       ORDER BY created_at DESC LIMIT 10`,
      [storeId, phone],
    ),
  ]);
  const leads = (Array.isArray(leadRows) ? leadRows : []).map((row) => mapLead(row as Record<string, unknown>));
  const done = leads.filter((lead) => lead.status === "ordered" || lead.status === "recovered");
  const black = Array.isArray(blackRows) ? (blackRows[0] as Record<string, unknown> | undefined) : undefined;
  return {
    phone,
    name: leads.find((lead) => lead.customerName)?.customerName ?? null,
    leads,
    stats: {
      total: leads.length,
      ordered: done.length,
      incomplete: leads.filter((lead) => lead.status === "incomplete").length,
      blocked: leads.filter((lead) => lead.status === "blocked").length,
      orderedValue: done.reduce((sum, lead) => sum + lead.cartValue, 0),
    },
    blacklisted: Boolean(black),
    blacklistReason: black ? asText(black.reason) : null,
    smsCampaigns: (Array.isArray(campaignRows) ? campaignRows : []).map((raw) => {
      const row = raw as Record<string, unknown>;
      return { kind: String(row.kind), createdAt: new Date(String(row.created_at)).toISOString() };
    }),
  };
}

export type LiveLead = {
  id: string;
  customerName: string;
  phone: string;
  status: string;
  productSummary: string;
  cartValue: number;
  source: string;
  createdAt: string;
};

/** Leads created after `since` (DB clock), newest first, for the panel's live alerts. */
export async function newLeadsSince(storeId: string, since: string | null, limit = 5): Promise<{ now: string; leads: LiveLead[]; total: number }> {
  const sql = getSql();
  const clock = await sql.query(`SELECT now() AS now`, []);
  const now = new Date(String((clock[0] as Record<string, unknown>).now)).toISOString();
  const sinceDate = since ? new Date(since) : null;
  if (!sinceDate || Number.isNaN(sinceDate.getTime())) return { now, leads: [], total: 0 };
  const rows = await sql.query(
    `SELECT id, customer_name, phone_raw, phone_normalized, status, product_summary, cart_value, source, shown_at AS created_at,
            COUNT(*) OVER () AS total
       FROM leads
      WHERE store_id = $1 AND shown_at > $2 AND shown_at <= $3
      ORDER BY shown_at DESC
      LIMIT $4`,
    [storeId, sinceDate.toISOString(), now, Math.min(Math.max(Math.round(limit) || 5, 1), 30)],
  );
  const leads = rows.map((raw) => {
    const row = raw as Record<string, unknown>;
    return {
      id: asText(row.id) ?? "",
      customerName: asText(row.customer_name) ?? "",
      phone: asText(row.phone_normalized) || asText(row.phone_raw) || "",
      status: asText(row.status) ?? "",
      productSummary: asText(row.product_summary) ?? "",
      cartValue: asNumber(row.cart_value, 0),
      source: asText(row.source) ?? "",
      createdAt: row.created_at ? new Date(String(row.created_at)).toISOString() : "",
    };
  });
  const total = rows.length ? Number((rows[0] as Record<string, unknown>).total) || leads.length : 0;
  return { now, leads, total };
}

export type ParcelNews = { id: string; customerName: string; phone: string; courierStatus: string; courierProvider: string; cod: number; at: string };

/** Parcels that reached an end or ran into trouble after `since` (newest first), for the app's bell. */
export async function parcelNewsSince(storeId: string, since: string, limit = 30): Promise<{ parcels: ParcelNews[]; alerts: number }> {
  const sinceDate = new Date(since);
  if (Number.isNaN(sinceDate.getTime())) return { parcels: [], alerts: 0 };
  const rows = (await getSql().query(
    `SELECT id, customer_name, phone_raw, phone_normalized, courier_status, courier_provider, courier_cod, courier_status_at,
            COUNT(*) FILTER (WHERE courier_status NOT IN ('delivered', 'partial_delivered')) OVER () AS alerts
       FROM leads
      WHERE store_id = $1 AND courier_consignment_id IS NOT NULL AND courier_status_at > $2
        AND courier_status IN ('delivered', 'partial_delivered', 'cancelled', 'hold', 'cancelled_approval_pending', 'unknown_approval_pending', 'unknown', 'exceptional')
      ORDER BY courier_status_at DESC
      LIMIT $3`,
    [storeId, sinceDate.toISOString(), Math.min(Math.max(Math.round(limit) || 30, 1), 30)],
  )) as Record<string, unknown>[];
  const parcels = rows.map((row) => ({
    id: asText(row.id) ?? "",
    customerName: asText(row.customer_name) ?? "",
    phone: asText(row.phone_normalized) || asText(row.phone_raw) || "",
    courierStatus: asText(row.courier_status) ?? "",
    courierProvider: asText(row.courier_provider) ?? "steadfast",
    cod: asNumber(row.courier_cod, 0),
    at: row.courier_status_at ? new Date(String(row.courier_status_at)).toISOString() : "",
  }));
  return { parcels, alerts: rows.length ? Number(rows[0].alerts) || 0 : 0 };
}

/** How long an unfinished website checkout stays out of the panel, so nobody calls a buyer mid-checkout. */
export const QUIET_MINUTES = 10;

/**
 * Shows hidden website checkouts that became an order, or are now 10+ minutes old and still not
 * ordered, and sends the one alert for each ("new order" or "incomplete order"). The UPDATE claims each lead once, so running it from
 * the timer, the panel poll and the cron at the same time never alerts twice.
 */
export async function revealQuietLeads(storeId?: string): Promise<number> {
  const rows = (await getSql().query(
    `UPDATE leads SET shown_at = now()
      WHERE shown_at IS NULL
        AND ($1::uuid IS NULL OR store_id = $1)
        AND (status <> 'incomplete' OR created_at <= now() - ($2::int * interval '1 minute'))
      RETURNING ${LEAD_RETURNING}`,
    [storeId ?? null, QUIET_MINUTES],
  )) as Record<string, unknown>[];
  // A checkout that turned into an order while hidden gets its first alert now, as "new order".
  for (const row of rows) announceNewLead(mapLead(row));
  return rows.length;
}

const quietTimers = new Set<string>();

function scheduleQuietReveal(storeId: string, leadId: string): void {
  if (quietTimers.has(leadId)) return;
  quietTimers.add(leadId);
  setTimeout(() => {
    quietTimers.delete(leadId);
    void revealQuietLeads(storeId).catch(() => undefined);
  }, QUIET_MINUTES * 60_000 + 15_000);
}
