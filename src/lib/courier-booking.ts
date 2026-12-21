import "server-only";

import { randomBytes } from "node:crypto";
import { getSql } from "@/lib/db";
import { HttpError, timingSafeStringEqual } from "@/lib/http";
import { findLead, PLACED_STATUS_SQL, type LeadRecord } from "@/lib/leads";
import { normalizeBdPhone } from "@/lib/phone";
import { DELIVERY_ISSUE_STATUSES, newTrackToken, notifyDeliveryIssue, notifyParcelSent } from "@/lib/parcel-notify";
import { pushToStore } from "@/lib/push";
import { seal, unseal } from "@/lib/seal";
import {
  SteadfastError,
  steadfastBalance,
  steadfastCreateOrder,
  steadfastStatus,
  type SteadfastKeys,
} from "@/lib/steadfast";
import type { StoreRecord } from "@/lib/stores";
import { NOT_WOO_SENT_SQL, wooStatusSent } from "@/lib/woo-status";

/**
 * Booking a lead's parcel with the shop's own courier account (Steadfast for now).
 *
 * The shop's keys are stored encrypted. A lead is "claimed" (courier_status = 'booking') before the
 * courier is called, so two clicks can't book it twice; the invoice is derived from the lead id, so
 * Steadfast itself refuses a second booking if a reply was lost. Delivery updates arrive by webhook
 * and, as a fallback, by polling open parcels while the panel is open.
 */

const KEYS_PURPOSE = "courier-keys-v1";
const TOKEN_PURPOSE = "courier-webhook-v1";

/**
 * The shop marked the lead "already sent" itself (booked by hand, from its Facebook page, or with
 * another courier). No consignment is stored; the lead just leaves the waiting list. Can be undone.
 */
export const SENT_ELSEWHERE = "sent_elsewhere";

/** Steadfast statuses after which the parcel no longer moves. */
export const FINAL_COURIER_STATUSES = new Set(["delivered", "partial_delivered", "cancelled"]);

type CourierRow = { provider: string | null; keys: SteadfastKeys | null; webhookToken: string | null };

async function loadCourier(storeId: string): Promise<CourierRow> {
  const rows = (await getSql().query(
    `SELECT courier_booking_provider, courier_booking_keys, courier_webhook_token FROM stores WHERE id = $1`,
    [storeId],
  )) as Record<string, unknown>[];
  const row = rows[0] ?? {};
  let keys: SteadfastKeys | null = null;
  const opened = unseal(row.courier_booking_keys as string | null, KEYS_PURPOSE);
  if (opened) {
    try {
      const parsed = JSON.parse(opened) as Partial<SteadfastKeys>;
      if (parsed.apiKey && parsed.secretKey) keys = { apiKey: parsed.apiKey, secretKey: parsed.secretKey };
    } catch {
      keys = null;
    }
  }
  return {
    provider: (row.courier_booking_provider as string | null) ?? null,
    keys,
    webhookToken: unseal(row.courier_webhook_token as string | null, TOKEN_PURPOSE),
  };
}

export type CourierSettingsView = {
  provider: string | null;
  connected: boolean;
  balance: number | null;
  balanceError: string | null;
  webhookUrl: string;
  webhookToken: string | null;
  apiKeyHint: string | null;
};

function hint(value: string): string {
  return value.length <= 6 ? "••••" : `${value.slice(0, 3)}••••${value.slice(-3)}`;
}

export async function courierSettings(storeId: string, origin: string, withBalance: boolean): Promise<CourierSettingsView> {
  const courier = await loadCourier(storeId);
  const connected = Boolean(courier.provider && courier.keys);
  let balance: number | null = null;
  let balanceError: string | null = null;
  if (connected && withBalance && courier.keys) {
    try {
      balance = await steadfastBalance(courier.keys);
    } catch (error) {
      balanceError = error instanceof Error ? error.message : "ব্যালান্স আনা যায়নি।";
    }
  }
  return {
    provider: connected ? courier.provider : null,
    connected,
    balance,
    balanceError,
    webhookUrl: `${origin.replace(/\/$/, "")}/api/webhooks/steadfast/${storeId}`,
    webhookToken: connected ? courier.webhookToken : null,
    apiKeyHint: courier.keys ? hint(courier.keys.apiKey) : null,
  };
}

/** Checks the keys with Steadfast first, so a typo is caught here and not at the first booking. */
export async function connectSteadfast(storeId: string, keys: SteadfastKeys): Promise<number> {
  let balance: number;
  try {
    balance = await steadfastBalance(keys);
  } catch (error) {
    if (error instanceof SteadfastError) throw new HttpError(400, error.message);
    throw error;
  }
  const current = await loadCourier(storeId);
  const token = current.webhookToken ?? randomBytes(24).toString("hex");
  await getSql().query(
    `UPDATE stores SET courier_booking_provider = 'steadfast', courier_booking_keys = $2, courier_webhook_token = $3 WHERE id = $1`,
    [storeId, seal(JSON.stringify(keys), KEYS_PURPOSE), seal(token, TOKEN_PURPOSE)],
  );
  return balance;
}

export async function disconnectCourier(storeId: string): Promise<void> {
  await getSql().query(`UPDATE stores SET courier_booking_provider = NULL, courier_booking_keys = NULL WHERE id = $1`, [storeId]);
}

/** What the customer pays the rider: products + delivery, minus an advance already paid. */
export function defaultCod(lead: LeadRecord): number {
  const itemsTotal = lead.cartItems.reduce((sum, item) => sum + item.price * item.qty, 0);
  const total = itemsTotal > 0 ? itemsTotal + lead.shippingCost : lead.cartValue;
  const advance = lead.advanceTrxId && lead.advanceRequired > 0 ? lead.advanceRequired : 0;
  return Math.max(0, Math.round(total - advance));
}

export function courierInvoice(leadId: string): string {
  return `SR-${leadId.replace(/-/g, "").slice(0, 16)}`;
}

/** Why this lead can't be booked as it stands, or null. */
export function courierBlocker(lead: LeadRecord): string | null {
  if (lead.courierConsignmentId) return "এই লিড আগেই কুরিয়ারে পাঠানো হয়েছে।";
  if (lead.courierStatus === SENT_ELSEWHERE) return "এই লিড আগেই কুরিয়ারে পাঠানো বলে চিহ্ন দেওয়া আছে।";
  if (wooStatusSent(lead.externalStatus)) return "আপনার সাইটে এই অর্ডার আগেই কুরিয়ারে পাঠানো দেখাচ্ছে।";
  if (lead.status === "blocked") return "ব্লক করা লিড কুরিয়ারে পাঠানো যায় না।";
  if (!lead.phoneNormalized) return "লিডে সঠিক ফোন নম্বর নেই।";
  if (!lead.address || lead.address.trim().length < 8) return "লিডে পুরো ঠিকানা নেই। আগে ঠিকানা বসান।";
  return null;
}

export type BookingInput = { name?: string; phone?: string; address?: string; cod?: number; note?: string | null };

export async function bookLeadCourier(store: StoreRecord, leadId: string, input: BookingInput = {}): Promise<LeadRecord | null> {
  const courier = await loadCourier(store.id);
  if (courier.provider !== "steadfast" || !courier.keys) {
    throw new HttpError(400, "কুরিয়ার অ্যাকাউন্ট যুক্ত নেই। কানেকশন হাবে Steadfast-এর API Key বসান।");
  }
  const lead = await findLead(store.id, leadId);
  if (!lead) throw new HttpError(404, "লিড পাওয়া যায়নি।");
  if (lead.courierConsignmentId) throw new HttpError(409, "এই লিড আগেই কুরিয়ারে পাঠানো হয়েছে।");
  if (lead.status === "blocked") throw new HttpError(400, "ব্লক করা লিড কুরিয়ারে পাঠানো যায় না।");

  const name = (input.name ?? lead.customerName ?? "").trim() || "Customer";
  const normalized = normalizeBdPhone(input.phone ?? lead.phoneNormalized ?? lead.phoneRaw ?? "");
  const phone = normalized.ok ? normalized.phone : null;
  const address = (input.address ?? lead.address ?? "").replace(/\s+/g, " ").trim();
  const cod = input.cod === undefined ? defaultCod(lead) : Math.round(input.cod);
  const note = (input.note ?? "").trim() || null;
  if (!phone) throw new HttpError(400, "সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন।");
  if (address.length < 8) throw new HttpError(400, "পুরো ঠিকানা দিন (এলাকা, থানা, জেলা)।");
  if (!Number.isFinite(cod) || cod < 0 || cod > 500_000) throw new HttpError(400, "COD টাকার পরিমাণ ঠিক নেই।");

  const sql = getSql();
  const claimed = (await sql.query(
    `UPDATE leads SET courier_status = 'booking', courier_error = NULL, courier_provider = 'steadfast', updated_at = now()
     WHERE id = $2 AND store_id = $1 AND courier_consignment_id IS NULL
       AND (courier_status IS DISTINCT FROM 'booking' OR updated_at < now() - interval '2 minutes')
     RETURNING id`,
    [store.id, leadId],
  )) as unknown[];
  if (!claimed.length) throw new HttpError(409, "এই লিড এখন কুরিয়ারে পাঠানো হচ্ছে। একটু পর রিফ্রেশ করুন।");

  try {
    const parcel = await steadfastCreateOrder(courier.keys, {
      invoice: courierInvoice(lead.id),
      name,
      phone,
      address,
      cod,
      note,
    });
    await sql.query(
      `UPDATE leads SET courier_consignment_id = $3, courier_tracking_code = $4, courier_status = $5, courier_cod = $6,
         courier_booked_at = now(), courier_status_at = now(), courier_error = NULL,
         track_token = COALESCE(track_token, $9),
         customer_name = COALESCE(NULLIF($7, ''), customer_name), address = $8,
         status = CASE WHEN status IN ('incomplete', 'ordered') THEN ${PLACED_STATUS_SQL} ELSE status END,
         sms_status = CASE WHEN sms_status = 'pending' THEN 'skipped' ELSE sms_status END,
         updated_at = now()
       WHERE id = $2 AND store_id = $1`,
      [store.id, lead.id, parcel.consignmentId.slice(0, 40), parcel.trackingCode.slice(0, 60) || null, parcel.status.slice(0, 40), cod, input.name ? name : "", address.slice(0, 500), newTrackToken()],
    );
    void notifyParcelSent(store.id, lead.id);
  } catch (error) {
    const text = error instanceof Error ? error.message : "কুরিয়ারে পাঠানো যায়নি।";
    await sql.query(`UPDATE leads SET courier_status = NULL, courier_error = $3, updated_at = now() WHERE id = $2 AND store_id = $1`, [
      store.id,
      lead.id,
      text.slice(0, 300),
    ]);
    if (error instanceof SteadfastError) throw new HttpError(error.auth ? 400 : 502, text);
    throw error;
  }
  return findLead(store.id, lead.id);
}

export type BulkResult = { id: string; ok: boolean; error?: string };

/**
 * Books every call-confirmed lead that isn't booked yet (at most 30 at a time). Leads whose Woo order
 * the shop already sent to a courier from its own site ("shipped", "in-courier", ...) are left out.
 */
export async function bookConfirmedLeads(store: StoreRecord): Promise<{ results: BulkResult[]; remaining: number }> {
  const rows = (await getSql().query(
    `SELECT id FROM leads
     WHERE store_id = $1 AND call_status = 'confirmed' AND courier_consignment_id IS NULL
       AND COALESCE(courier_status, '') NOT IN ('booking', '${SENT_ELSEWHERE}')
       AND status NOT IN ('blocked', 'closed') AND source IS DISTINCT FROM 'test'
       AND COALESCE(external_status, '') NOT IN ('cancelled', 'refunded', 'failed', 'trash')
       AND ${NOT_WOO_SENT_SQL}
       AND created_at >= now() - interval '30 days'
     ORDER BY created_at ASC
     LIMIT 31`,
    [store.id],
  )) as { id: string }[];
  const batch = rows.slice(0, 30);
  const results: BulkResult[] = [];
  for (const row of batch) {
    const lead = await findLead(store.id, String(row.id));
    const blocker = lead ? courierBlocker(lead) : "লিড পাওয়া যায়নি।";
    if (blocker) {
      results.push({ id: String(row.id), ok: false, error: blocker });
      continue;
    }
    try {
      await bookLeadCourier(store, String(row.id));
      results.push({ id: String(row.id), ok: true });
    } catch (error) {
      const text = error instanceof Error ? error.message : "পাঠানো যায়নি।";
      results.push({ id: String(row.id), ok: false, error: text });
      // Wrong keys or Steadfast down: the rest would fail the same way.
      if (error instanceof HttpError && error.status !== 400) break;
      if (/API Key|Secret Key|পৌঁছানো যায়নি/.test(text)) break;
    }
  }
  return { results, remaining: Math.max(0, rows.length - batch.length) };
}

/** "Already sent" (or its undo) from the lead card. Never touches a lead SalesRescue booked itself. */
export async function markSentElsewhere(storeId: string, leadId: string, sent: boolean): Promise<LeadRecord | null> {
  const rows = (await getSql().query(
    sent
      ? `UPDATE leads SET courier_status = '${SENT_ELSEWHERE}', courier_status_at = now(), courier_error = NULL, updated_at = now()
         WHERE id = $2 AND store_id = $1 AND courier_consignment_id IS NULL AND courier_status IS DISTINCT FROM 'booking'
         RETURNING id`
      : `UPDATE leads SET courier_status = NULL, courier_status_at = NULL, updated_at = now()
         WHERE id = $2 AND store_id = $1 AND courier_consignment_id IS NULL AND courier_status = '${SENT_ELSEWHERE}'
         RETURNING id`,
    [storeId, leadId],
  )) as unknown[];
  const lead = await findLead(storeId, leadId);
  if (!rows.length && sent && lead?.courierConsignmentId) throw new HttpError(409, "এই লিড আগেই কুরিয়ারে পাঠানো হয়েছে।");
  if (!rows.length && sent && lead?.courierStatus === "booking") throw new HttpError(409, "এই লিড এখন কুরিয়ারে পাঠানো হচ্ছে। একটু পর রিফ্রেশ করুন।");
  return lead;
}

/** How many confirmed leads are waiting to be booked. */
export async function confirmedWaiting(storeId: string): Promise<number> {
  const rows = (await getSql().query(
    `SELECT count(*)::int AS n FROM leads
     WHERE store_id = $1 AND call_status = 'confirmed' AND courier_consignment_id IS NULL
       AND COALESCE(courier_status, '') NOT IN ('booking', '${SENT_ELSEWHERE}')
       AND status NOT IN ('blocked', 'closed') AND source IS DISTINCT FROM 'test'
       AND COALESCE(external_status, '') NOT IN ('cancelled', 'refunded', 'failed', 'trash')
       AND ${NOT_WOO_SENT_SQL}
       AND created_at >= now() - interval '30 days'`,
    [storeId],
  )) as { n: number }[];
  return Number(rows[0]?.n ?? 0);
}

const STATUS_PUSH: Record<string, string> = {
  delivered: "ডেলিভারি হয়েছে",
  partial_delivered: "আংশিক ডেলিভারি হয়েছে",
  cancelled: "পার্সেল ফেরত/বাতিল হয়েছে",
  hold: "পার্সেল হোল্ডে আছে",
};

/** Saves a new courier status for a parcel; tells the shop's devices when it reaches an end. */
export async function applyCourierStatus(
  storeId: string,
  consignmentId: string,
  rawStatus: string,
  money: { charge?: number | null; collected?: number | null } = {},
): Promise<boolean> {
  const status = rawStatus.trim().toLowerCase().slice(0, 40);
  if (!status) return false;
  const charge = typeof money.charge === "number" && Number.isFinite(money.charge) && money.charge >= 0 ? Math.round(money.charge) : null;
  const collected =
    typeof money.collected === "number" && Number.isFinite(money.collected) && money.collected >= 0 && (status === "delivered" || status === "partial_delivered")
      ? Math.round(money.collected)
      : null;
  if (charge !== null || collected !== null) {
    // Steadfast's own numbers replace the shop's estimate in the money view.
    await getSql().query(
      `UPDATE leads SET courier_charge = COALESCE($3, courier_charge), courier_collected = COALESCE($4, courier_collected)
       WHERE store_id = $1 AND courier_consignment_id = $2`,
      [storeId, consignmentId, charge, collected],
    );
  }
  const rows = (await getSql().query(
    `UPDATE leads SET courier_status = $3, courier_status_at = now(), updated_at = now()
     WHERE store_id = $1 AND courier_consignment_id = $2 AND courier_status IS DISTINCT FROM $3
     RETURNING id, customer_name, phone_normalized, courier_cod`,
    [storeId, consignmentId, status],
  )) as Record<string, unknown>[];
  const row = rows[0];
  if (!row) {
    await getSql().query(`UPDATE leads SET courier_status_at = now() WHERE store_id = $1 AND courier_consignment_id = $2`, [storeId, consignmentId]);
    return false;
  }
  if ((DELIVERY_ISSUE_STATUSES as readonly string[]).includes(status)) {
    void notifyDeliveryIssue(storeId, String(row.id));
    return true;
  }
  const label = STATUS_PUSH[status];
  if (label) {
    const who = String(row.customer_name || row.phone_normalized || "");
    const cod = Number(row.courier_cod ?? 0);
    void pushToStore(storeId, {
      title: `Steadfast: ${label}`,
      body: [who, cod > 0 ? `৳${cod.toLocaleString("en-US")}` : ""].filter(Boolean).join(" · "),
      url: "/dashboard?tab=leads&source=push",
      tag: `courier-${String(row.id)}`,
    }).catch(() => undefined);
  }
  return true;
}

export function webhookTokenMatches(expected: string | null, given: string): boolean {
  if (!expected || !given) return false;
  return timingSafeStringEqual(expected, given);
}

export async function storeWebhookToken(storeId: string): Promise<string | null> {
  const courier = await loadCourier(storeId);
  return courier.provider ? courier.webhookToken : null;
}

const lastRefresh = new Map<string, number>();

/**
 * Fallback for shops that didn't set up the webhook: while the panel is open, ask Steadfast about
 * open parcels at most every 20 minutes per shop, each parcel at most hourly.
 */
export async function refreshCourierStatuses(storeId: string): Promise<number> {
  const now = Date.now();
  if (now - (lastRefresh.get(storeId) ?? 0) < 20 * 60 * 1000) return 0;
  lastRefresh.set(storeId, now);
  const courier = await loadCourier(storeId);
  if (courier.provider !== "steadfast" || !courier.keys) return 0;
  const rows = (await getSql().query(
    `SELECT courier_consignment_id FROM leads
     WHERE store_id = $1 AND courier_provider = 'steadfast' AND courier_consignment_id IS NOT NULL
       AND COALESCE(courier_status, '') NOT IN ('delivered', 'partial_delivered', 'cancelled')
       AND courier_booked_at >= now() - interval '30 days'
       AND (courier_status_at IS NULL OR courier_status_at < now() - interval '1 hour')
     ORDER BY courier_status_at ASC NULLS FIRST
     LIMIT 15`,
    [storeId],
  )) as Record<string, unknown>[];
  let changed = 0;
  for (const row of rows) {
    const cid = String(row.courier_consignment_id);
    try {
      const status = await steadfastStatus(courier.keys, cid);
      if (status && (await applyCourierStatus(storeId, cid, status))) changed += 1;
    } catch (error) {
      if (error instanceof SteadfastError && error.auth) break;
    }
  }
  return changed;
}

/** Asks the courier about one parcel (for the buyer's tracking page). Quietly does nothing on failure. */
export async function refreshOneParcel(storeId: string, consignmentId: string): Promise<void> {
  try {
    const courier = await loadCourier(storeId);
    if (courier.provider !== "steadfast" || !courier.keys) return;
    const status = await steadfastStatus(courier.keys, consignmentId);
    if (status) await applyCourierStatus(storeId, consignmentId, status);
    else await getSql().query(`UPDATE leads SET courier_status_at = now() WHERE store_id = $1 AND courier_consignment_id = $2`, [storeId, consignmentId]);
  } catch {
    // The page still shows the last known status.
  }
}
