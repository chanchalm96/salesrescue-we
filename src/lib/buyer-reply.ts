import "server-only";

import { randomBytes } from "node:crypto";
import { getSql } from "@/lib/db";
import { pushToStore } from "@/lib/push";
import { SITE_URL } from "@/lib/seo";
import { sendStoreSms } from "@/lib/sms";

/**
 * Buyer answers without a phone call:
 *  - confirm link: a new order gets one SMS with a link where the buyer taps "confirm" or "cancel"
 *    (stores.confirm_sms, off by default);
 *  - delivery problem: on the tracking page the buyer says what to do (send again, another day,
 *    new address, cancel). The shop gets a phone notification and sees the answer on the lead.
 */
export const REPLY_CHOICES = ["confirmed", "cancelled", "retry", "later", "address"] as const;
export type ReplyChoice = (typeof REPLY_CHOICES)[number];

export const REPLY_LABEL: Record<ReplyChoice, string> = {
  confirmed: "কাস্টমার অর্ডার নিশ্চিত করেছেন",
  cancelled: "কাস্টমার অর্ডার বাতিল করেছেন",
  retry: "কাস্টমার আবার পাঠাতে বলেছেন",
  later: "কাস্টমার অন্য দিন নিতে চান",
  address: "কাস্টমার ঠিকানা বদলাতে চান",
};

export function confirmLink(token: string): string {
  return `${SITE_URL.replace(/^https?:\/\//, "").replace(/\/$/, "")}/c/${token}`;
}

export function confirmSmsText(storeName: string, amount: number, token: string): string {
  const money = amount > 0 ? ` ৳${amount.toLocaleString("en-US")}` : "";
  return `${storeName}: আপনার${money} অর্ডারটি পেয়েছি। নিশ্চিত করতে বা বাতিল করতে চাপুন: ${confirmLink(token)}`;
}

/** Texts the buyer of a new order once, when the shop turned it on. Never throws. */
export async function sendConfirmSms(storeId: string, leadId: string): Promise<void> {
  try {
    const sql = getSql();
    const token = randomBytes(6).toString("base64url");
    const rows = (await sql.query(
      `UPDATE leads l SET confirm_token = $3, confirm_sms_at = now()
         FROM stores s
        WHERE l.store_id = $1 AND l.id = $2 AND s.id = l.store_id AND s.confirm_sms = true
          AND s.sms_provider IS DISTINCT FROM 'none' AND s.sms_api_key IS NOT NULL
          AND l.confirm_sms_at IS NULL AND l.status = 'ordered' AND l.phone_normalized IS NOT NULL
          AND COALESCE(l.call_status, 'pending') = 'pending' AND l.source IS DISTINCT FROM 'test'
       RETURNING l.phone_normalized, l.cart_value, s.name, s.sms_provider, s.sms_api_key, s.sms_sender_id`,
      [storeId, leadId, token],
    )) as Record<string, unknown>[];
    const r = rows[0];
    if (!r) return;
    await sendStoreSms(
      { smsProvider: String(r.sms_provider), smsApiKey: r.sms_api_key as string, smsSenderId: (r.sms_sender_id as string | null) ?? null, name: String(r.name) },
      String(r.phone_normalized),
      confirmSmsText(String(r.name), Number(r.cart_value ?? 0), token),
    );
  } catch (error) {
    console.error("[confirm-sms]", error instanceof Error ? error.message : error);
  }
}

export type ConfirmView = { storeName: string; storePhone: string | null; firstName: string | null; product: string | null; amount: number; reply: ReplyChoice | null; closed: boolean };

export async function loadConfirm(token: string): Promise<ConfirmView | null> {
  if (!/^[A-Za-z0-9_-]{6,20}$/.test(token)) return null;
  const rows = (await getSql().query(
    `SELECT l.customer_name, l.product_summary, l.cart_value, l.buyer_reply, l.status, l.courier_consignment_id, s.name, s.phone
       FROM leads l JOIN stores s ON s.id = l.store_id WHERE l.confirm_token = $1`,
    [token],
  )) as Record<string, unknown>[];
  const r = rows[0];
  if (!r) return null;
  const name = String(r.customer_name ?? "").trim();
  const reply = REPLY_CHOICES.includes(r.buyer_reply as ReplyChoice) ? (r.buyer_reply as ReplyChoice) : null;
  return {
    storeName: String(r.name ?? ""),
    storePhone: (r.phone as string | null) ?? null,
    firstName: name ? name.split(/\s+/)[0] : null,
    product: (r.product_summary as string | null) ?? null,
    amount: Number(r.cart_value ?? 0),
    reply,
    // Once the parcel is booked or the order is closed, the answer can't change any more.
    closed: Boolean(r.courier_consignment_id) || r.status === "closed" || r.status === "blocked",
  };
}

async function notify(storeId: string, leadId: string, who: string, choice: ReplyChoice, note: string | null): Promise<void> {
  await pushToStore(storeId, {
    title: REPLY_LABEL[choice],
    body: [who, note].filter(Boolean).join(" · ").slice(0, 180),
    url: "/dashboard?tab=leads&source=push",
    tag: `lead-${leadId}`,
  }).catch(() => undefined);
}

/** The buyer's answer on the confirm page. */
export async function answerConfirm(token: string, choice: "confirmed" | "cancelled"): Promise<boolean> {
  const rows = (await getSql().query(
    `UPDATE leads SET buyer_reply = $2, buyer_reply_at = now(), buyer_reply_note = NULL,
            call_status = CASE WHEN $2 = 'confirmed' THEN 'confirmed' ELSE call_status END,
            call_note = CASE WHEN $2 = 'confirmed' THEN COALESCE(NULLIF(call_note, '') || ' · ', '') || 'SMS লিংকে কাস্টমার নিশ্চিত করেছেন'
                             ELSE COALESCE(NULLIF(call_note, '') || ' · ', '') || 'SMS লিংকে কাস্টমার বাতিল করেছেন' END,
            updated_at = now()
      WHERE confirm_token = $1 AND courier_consignment_id IS NULL AND status NOT IN ('closed', 'blocked')
        AND buyer_reply IS DISTINCT FROM $2
      RETURNING id, store_id, customer_name, phone_normalized`,
    [token, choice],
  )) as Record<string, unknown>[];
  const r = rows[0];
  if (!r) return false;
  await notify(String(r.store_id), String(r.id), String(r.customer_name || r.phone_normalized || ""), choice, null);
  return true;
}

/** The buyer's answer to a failed delivery, from the tracking page. */
export async function answerDeliveryProblem(trackToken: string, choice: "retry" | "later" | "address" | "cancelled", note: string | null): Promise<boolean> {
  const rows = (await getSql().query(
    `UPDATE leads SET buyer_reply = $2, buyer_reply_note = $3, buyer_reply_at = now(), updated_at = now()
      WHERE track_token = $1 AND courier_consignment_id IS NOT NULL
        AND COALESCE(courier_status, '') NOT IN ('delivered', 'partial_delivered', 'cancelled')
        AND (buyer_reply_at IS NULL OR buyer_reply_at < now() - interval '2 minutes')
      RETURNING id, store_id, customer_name, phone_normalized`,
    [trackToken, choice, note],
  )) as Record<string, unknown>[];
  const r = rows[0];
  if (!r) return false;
  await notify(String(r.store_id), String(r.id), String(r.customer_name || r.phone_normalized || ""), choice, note);
  return true;
}
