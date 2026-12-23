import "server-only";

import { randomBytes } from "node:crypto";
import { getSql } from "@/lib/db";
import { pushToStore } from "@/lib/push";
import { SITE_URL } from "@/lib/seo";
import { sendStoreSms } from "@/lib/sms";

/**
 * Parcel updates for the buyer: a short public tracking link, an SMS when the parcel is handed to
 * the courier, and an SMS when the courier couldn't deliver (hold / return pending), so the buyer
 * calls back before the parcel comes home as a return. Each SMS goes at most once per parcel and
 * through the shop's own SMS account, only when the shop has one and hasn't switched it off.
 */

/** Courier statuses that mean "the rider couldn't deliver, the parcel can still be saved". */
export const DELIVERY_ISSUE_STATUSES = ["hold", "cancelled_approval_pending", "unknown_approval_pending", "unknown"] as const;
export const DELIVERY_ISSUE_SQL = `(${DELIVERY_ISSUE_STATUSES.map((s) => `'${s}'`).join(", ")})`;

export function newTrackToken(): string {
  return randomBytes(6).toString("base64url");
}

export function trackLink(token: string): string {
  return `${SITE_URL.replace(/^https?:\/\//, "").replace(/\/$/, "")}/t/${token}`;
}

type NotifyRow = {
  leadId: string;
  phone: string | null;
  name: string | null;
  cod: number;
  token: string | null;
  storeName: string;
  storePhone: string | null;
  smsProvider: string;
  smsApiKey: string | null;
  smsSenderId: string | null;
  parcelSms: boolean;
  ndrSms: boolean;
  parcelSmsAt: string | null;
  ndrSmsAt: string | null;
};

async function loadRow(storeId: string, leadId: string): Promise<NotifyRow | null> {
  const rows = (await getSql().query(
    `SELECT l.id, l.phone_normalized, l.customer_name, l.courier_cod, l.track_token, l.parcel_sms_at, l.ndr_sms_at,
       s.name AS store_name, s.phone AS store_phone, s.sms_provider, s.sms_api_key, s.sms_sender_id, s.parcel_sms, s.ndr_sms
     FROM leads l JOIN stores s ON s.id = l.store_id
     WHERE l.store_id = $1 AND l.id = $2 AND l.source IS DISTINCT FROM 'test'`,
    [storeId, leadId],
  )) as Record<string, unknown>[];
  const r = rows[0];
  if (!r) return null;
  return {
    leadId: String(r.id),
    phone: (r.phone_normalized as string | null) ?? null,
    name: (r.customer_name as string | null) ?? null,
    cod: Number(r.courier_cod ?? 0),
    token: (r.track_token as string | null) ?? null,
    storeName: String(r.store_name ?? ""),
    storePhone: (r.store_phone as string | null) ?? null,
    smsProvider: String(r.sms_provider ?? "none"),
    smsApiKey: (r.sms_api_key as string | null) ?? null,
    smsSenderId: (r.sms_sender_id as string | null) ?? null,
    parcelSms: r.parcel_sms !== false,
    ndrSms: r.ndr_sms !== false,
    parcelSmsAt: r.parcel_sms_at ? String(r.parcel_sms_at) : null,
    ndrSmsAt: r.ndr_sms_at ? String(r.ndr_sms_at) : null,
  };
}

function canText(row: NotifyRow): boolean {
  return row.smsProvider !== "none" && Boolean(row.smsApiKey) && Boolean(row.phone && /^01[3-9]\d{8}$/.test(row.phone));
}

/** Claims the one-time SMS slot for this parcel, so a retry or a second webhook can't text twice. */
async function claim(leadId: string, column: "parcel_sms_at" | "ndr_sms_at"): Promise<boolean> {
  const rows = (await getSql().query(`UPDATE leads SET ${column} = now() WHERE id = $1 AND ${column} IS NULL RETURNING id`, [leadId])) as unknown[];
  return rows.length > 0;
}

export function dispatchSmsText(storeName: string, cod: number, token: string | null): string {
  const money = cod > 0 ? ` ডেলিভারির সময় ৳${cod} রেডি রাখুন।` : "";
  const link = token ? ` ট্র্যাক: ${trackLink(token)}` : "";
  return `${storeName}: আপনার অর্ডার কুরিয়ারে পাঠানো হয়েছে।${money}${link}`;
}

export function issueSmsText(storeName: string, storePhone: string | null, token: string | null): string {
  const call = storePhone ? ` পার্সেলটি নিতে ${storePhone} নম্বরে কল করুন।` : " পার্সেলটি নিতে আমাদের সাথে যোগাযোগ করুন।";
  const link = token ? ` ${trackLink(token)}` : "";
  return `${storeName}: ডেলিভারিম্যান আপনার পার্সেল পৌঁছে দিতে পারেননি।${call}${link}`;
}

/** After a parcel is booked: text the buyer once that it's on the way. Never throws. */
export async function notifyParcelSent(storeId: string, leadId: string): Promise<void> {
  try {
    const row = await loadRow(storeId, leadId);
    if (!row || !row.parcelSms || row.parcelSmsAt || !canText(row)) return;
    if (!(await claim(leadId, "parcel_sms_at"))) return;
    await sendStoreSms(
      { smsProvider: row.smsProvider, smsApiKey: row.smsApiKey, smsSenderId: row.smsSenderId, name: row.storeName },
      row.phone as string,
      dispatchSmsText(row.storeName, row.cod, row.token),
    );
  } catch (error) {
    console.error("[parcel-sms] sent", error instanceof Error ? error.message : error);
  }
}

/** When the courier reports a delivery problem: tell the shop now and text the buyer once. Never throws. */
export async function notifyDeliveryIssue(storeId: string, leadId: string): Promise<void> {
  try {
    const row = await loadRow(storeId, leadId);
    if (!row) return;
    const who = row.name || row.phone || "";
    void pushToStore(storeId, {
      title: "ডেলিভারি সমস্যা: কাস্টমারকে কল করুন",
      body: [who, row.cod > 0 ? `৳${row.cod.toLocaleString("en-US")}` : "", "ফেরত আসার আগে বাঁচান"].filter(Boolean).join(" · "),
      url: "/dashboard?tab=leads&source=push",
      tag: `ndr-${row.leadId}`,
    }).catch(() => undefined);
    if (!row.ndrSms || row.ndrSmsAt || !canText(row)) return;
    if (!(await claim(leadId, "ndr_sms_at"))) return;
    await sendStoreSms(
      { smsProvider: row.smsProvider, smsApiKey: row.smsApiKey, smsSenderId: row.smsSenderId, name: row.storeName },
      row.phone as string,
      issueSmsText(row.storeName, row.storePhone, row.token),
    );
  } catch (error) {
    console.error("[parcel-sms] issue", error instanceof Error ? error.message : error);
  }
}

export type ParcelPrefs = { parcelSms: boolean; ndrSms: boolean; smsReady: boolean; autoBook: boolean };

export async function parcelPrefs(storeId: string): Promise<ParcelPrefs> {
  const rows = (await getSql().query(`SELECT parcel_sms, ndr_sms, auto_courier_book, sms_provider, sms_api_key FROM stores WHERE id = $1`, [storeId])) as Record<string, unknown>[];
  const r = rows[0] ?? {};
  return {
    parcelSms: r.parcel_sms !== false,
    ndrSms: r.ndr_sms !== false,
    autoBook: r.auto_courier_book === true,
    smsReady: String(r.sms_provider ?? "none") !== "none" && Boolean(r.sms_api_key),
  };
}

export async function saveParcelPrefs(storeId: string, prefs: { parcelSms?: boolean; ndrSms?: boolean; autoBook?: boolean }): Promise<void> {
  await getSql().query(
    `UPDATE stores SET parcel_sms = COALESCE($2, parcel_sms), ndr_sms = COALESCE($3, ndr_sms), auto_courier_book = COALESCE($4, auto_courier_book) WHERE id = $1`,
    [storeId, prefs.parcelSms ?? null, prefs.ndrSms ?? null, prefs.autoBook ?? null],
  );
}

export type TrackView = {
  storeName: string;
  storePhone: string | null;
  firstName: string | null;
  product: string | null;
  cod: number;
  status: string | null;
  trackingCode: string | null;
  /** The courier's own tracking page, and its name for the button. */
  courierLink: string | null;
  courierName: string;
  bookedAt: string | null;
  statusAt: string | null;
};

function courierLinkFor(provider: string | null, code: string | null): string | null {
  if (!code) return null;
  if (provider === "pathao") return `https://merchant.pathao.com/tracking?consignment_id=${encodeURIComponent(code)}`;
  if (provider === "carrybee") return `https://carrybee.com/track?id=${encodeURIComponent(code)}`;
  return `https://steadfast.com.bd/t/${encodeURIComponent(code)}`;
}

/** What the public tracking page shows: no full name, phone or address. */
export async function loadTrack(token: string): Promise<(TrackView & { storeId: string; consignmentId: string | null; stale: boolean }) | null> {
  if (!/^[A-Za-z0-9_-]{6,20}$/.test(token)) return null;
  const rows = (await getSql().query(
    `SELECT l.store_id, l.customer_name, l.product_summary, l.courier_cod, l.courier_status, l.courier_tracking_code,
       l.courier_consignment_id, l.courier_provider, l.courier_booked_at, l.courier_status_at,
       (l.courier_status_at IS NULL OR l.courier_status_at < now() - interval '30 minutes') AS stale, s.name AS store_name, s.phone AS store_phone
     FROM leads l JOIN stores s ON s.id = l.store_id WHERE l.track_token = $1`,
    [token],
  )) as Record<string, unknown>[];
  const r = rows[0];
  if (!r) return null;
  const name = String(r.customer_name ?? "").trim();
  return {
    storeId: String(r.store_id),
    consignmentId: (r.courier_consignment_id as string | null) ?? null,
    storeName: String(r.store_name ?? ""),
    storePhone: (r.store_phone as string | null) ?? null,
    firstName: name ? name.split(/\s+/)[0] : null,
    product: (r.product_summary as string | null) ?? null,
    cod: Number(r.courier_cod ?? 0),
    status: (r.courier_status as string | null) ?? null,
    trackingCode: (r.courier_tracking_code as string | null) ?? null,
    courierLink: courierLinkFor(r.courier_provider as string | null, (r.courier_tracking_code as string | null) ?? null),
    courierName: r.courier_provider === "pathao" ? "Pathao" : r.courier_provider === "carrybee" ? "Carrybee" : "Steadfast",
    bookedAt: r.courier_booked_at ? new Date(String(r.courier_booked_at)).toISOString() : null,
    statusAt: r.courier_status_at ? new Date(String(r.courier_status_at)).toISOString() : null,
    stale: r.stale === true,
  };
}
