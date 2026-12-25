import "server-only";

import { createHash } from "node:crypto";
import { getSql } from "@/lib/db";
import { seal, unseal } from "@/lib/seal";
import type { AdInfo } from "@/lib/ad-info";

/**
 * Facebook Conversions API with the shop's own pixel and token (no Meta app review needed).
 * Purchase is sent only when the courier marks the parcel delivered, so Facebook learns from
 * buyers who really took the parcel, not from fake or returned orders.
 */
const PURPOSE = "fb-capi-token";
const GRAPH = "https://graph.facebook.com/v21.0";

export type CapiSettings = { pixelId: string; hasToken: boolean; testCode: string; lastSentAt: string | null; lastError: string | null };

export async function capiSettings(storeId: string): Promise<CapiSettings> {
  const rows = (await getSql().query(
    `SELECT fb_pixel_id, fb_capi_token, fb_test_code, fb_capi_last_at, fb_capi_error FROM stores WHERE id = $1`,
    [storeId],
  )) as Record<string, unknown>[];
  const r = rows[0] ?? {};
  return {
    pixelId: (r.fb_pixel_id as string) ?? "",
    hasToken: Boolean(r.fb_capi_token),
    testCode: (r.fb_test_code as string) ?? "",
    lastSentAt: r.fb_capi_last_at ? new Date(r.fb_capi_last_at as string).toISOString() : null,
    lastError: (r.fb_capi_error as string) ?? null,
  };
}

/** The shop's pixel for browser events, and whether delivered-only Purchase is on. */
export async function storePixel(storeId: string): Promise<{ pixelId: string; capiOn: boolean }> {
  const s = await capiSettings(storeId);
  return { pixelId: s.pixelId, capiOn: Boolean(s.pixelId && s.hasToken) };
}

export async function saveCapiSettings(storeId: string, input: { pixelId: string; token?: string; testCode: string }): Promise<void> {
  const sql = getSql();
  await sql.query(`UPDATE stores SET fb_pixel_id = NULLIF($2, ''), fb_test_code = NULLIF($3, '') WHERE id = $1`, [storeId, input.pixelId, input.testCode]);
  if (input.token) await sql.query(`UPDATE stores SET fb_capi_token = $2, fb_capi_error = NULL WHERE id = $1`, [storeId, seal(input.token, PURPOSE)]);
}

export async function clearCapi(storeId: string): Promise<void> {
  await getSql().query(`UPDATE stores SET fb_capi_token = NULL, fb_capi_error = NULL, fb_test_code = NULL WHERE id = $1`, [storeId]);
}

const sha = (v: string) => createHash("sha256").update(v.trim().toLowerCase()).digest("hex");

/** 01XXXXXXXXX -> 8801XXXXXXXXX, as Facebook wants (country code, digits only). */
export function metaPhone(phone: string | null | undefined): string | null {
  const d = (phone ?? "").replace(/\D/g, "");
  if (/^01\d{9}$/.test(d)) return `88${d}`;
  if (/^8801\d{9}$/.test(d)) return d;
  return null;
}

type LeadForEvent = {
  id: string;
  phone: string | null;
  name: string | null;
  district: string | null;
  value: number;
  ad: AdInfo | null;
  createdAt: string;
};

export function purchaseEvent(lead: LeadForEvent, nowSec = Math.floor(Date.now() / 1000)) {
  const user: Record<string, unknown> = { country: [sha("bd")] };
  const ph = metaPhone(lead.phone);
  if (ph) {
    user.ph = [sha(ph)];
    user.external_id = [sha(ph)];
  }
  const first = (lead.name ?? "").trim().split(/\s+/)[0];
  if (first && /^[a-z]+$/i.test(first)) user.fn = [sha(first)];
  if (lead.district && /^[a-z\s]+$/i.test(lead.district)) user.ct = [sha(lead.district.replace(/\s+/g, ""))];
  if (lead.ad?.ip) user.client_ip_address = lead.ad.ip;
  if (lead.ad?.ua) user.client_user_agent = lead.ad.ua;
  if (lead.ad?.fbc) user.fbc = lead.ad.fbc;
  if (lead.ad?.fbp) user.fbp = lead.ad.fbp;
  return {
    event_name: "Purchase",
    event_time: nowSec,
    event_id: `sr-${lead.id}`,
    action_source: "website",
    ...(lead.ad?.url ? { event_source_url: lead.ad.url } : {}),
    user_data: user,
    custom_data: { currency: "BDT", value: Math.max(0, lead.value), order_id: lead.id, content_type: "product" },
  };
}

async function post(pixelId: string, token: string, events: unknown[], testCode: string | null): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`${GRAPH}/${encodeURIComponent(pixelId)}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: events, access_token: token, ...(testCode ? { test_event_code: testCode } : {}) }),
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    if (!res.ok) return { ok: false, error: (data?.error?.message ?? `HTTP ${res.status}`).slice(0, 300) };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message.slice(0, 300) : "network error" };
  }
}

async function loadKeys(storeId: string): Promise<{ pixelId: string; token: string; testCode: string | null } | null> {
  const rows = (await getSql().query(`SELECT fb_pixel_id, fb_capi_token, fb_test_code FROM stores WHERE id = $1`, [storeId])) as Record<string, unknown>[];
  const r = rows[0];
  const token = unseal(r?.fb_capi_token as string | null, PURPOSE);
  if (!r?.fb_pixel_id || !token) return null;
  return { pixelId: String(r.fb_pixel_id), token, testCode: (r.fb_test_code as string) || null };
}

async function note(storeId: string, error: string | null): Promise<void> {
  await getSql().query(
    error ? `UPDATE stores SET fb_capi_error = $2 WHERE id = $1` : `UPDATE stores SET fb_capi_last_at = now(), fb_capi_error = NULL WHERE id = $1`,
    error ? [storeId, error] : [storeId],
  );
}

/** Sends Purchase for a delivered order once. Never throws. */
export async function sendDeliveredPurchase(storeId: string, leadId: string): Promise<void> {
  try {
    const keys = await loadKeys(storeId);
    if (!keys) return;
    const sql = getSql();
    // Claim the lead so a repeated webhook doesn't send twice.
    const rows = (await sql.query(
      `UPDATE leads SET capi_sent_at = now() WHERE store_id = $1 AND id = $2 AND capi_sent_at IS NULL AND source IS DISTINCT FROM 'test'
       RETURNING id, phone_normalized, customer_name, district, cart_value, courier_collected, courier_cod, ad_info, created_at`,
      [storeId, leadId],
    )) as Record<string, unknown>[];
    const r = rows[0];
    if (!r) return;
    const value = Number(r.courier_collected ?? 0) || Number(r.courier_cod ?? 0) || Number(r.cart_value ?? 0);
    const result = await post(keys.pixelId, keys.token, [
      purchaseEvent({
        id: String(r.id),
        phone: r.phone_normalized as string | null,
        name: r.customer_name as string | null,
        district: r.district as string | null,
        value,
        ad: (r.ad_info as AdInfo | null) ?? null,
        createdAt: String(r.created_at),
      }),
    ], keys.testCode);
    if (!result.ok) await sql.query(`UPDATE leads SET capi_sent_at = NULL WHERE id = $1`, [leadId]);
    await note(storeId, result.ok ? null : result.error ?? "error");
  } catch {
    // never block a courier update
  }
}

/** A test Purchase with the shop's test event code, to see it in Events Manager. */
export async function sendTestPurchase(storeId: string): Promise<{ ok: boolean; error?: string }> {
  const keys = await loadKeys(storeId);
  if (!keys) return { ok: false, error: "আগে পিক্সেল আইডি আর টোকেন সেভ করুন।" };
  const result = await post(
    keys.pixelId,
    keys.token,
    [purchaseEvent({ id: `test-${Date.now()}`, phone: "01700000000", name: "Test", district: "Dhaka", value: 1, ad: null, createdAt: new Date().toISOString() })],
    keys.testCode,
  );
  await note(storeId, result.ok ? null : result.error ?? "error");
  return result;
}
