import "server-only";

import { createHmac } from "node:crypto";
import { getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { findLead, PLACED_STATUS_SQL, type LeadRecord } from "@/lib/leads";
import { createShopifyOrder } from "@/lib/shopify-orders";
import type { StoreRecord } from "@/lib/stores";

/**
 * Turning a call-confirmed lead into a real WooCommerce order.
 *
 * The lead is marked "queued", then pushed straight to the shop's plugin
 * (`/?rest_route=/salesrescue/v1/order`, signed with the shop's API key). If the site can't be
 * reached, the plugin picks queued jobs up itself every few minutes (`/api/plugin/pending-orders`).
 * The plugin never creates two orders for one lead.
 */

export type WooJob = {
  leadId: string;
  name: string | null;
  phone: string;
  address: string | null;
  district: string | null;
  isDhaka: boolean;
  items: LeadRecord["cartItems"];
  shipping: number;
  total: number;
  advancePaid: number;
  advanceTrxId: string | null;
  note: string | null;
  /** Use each line's own price (the landing page's offer price) instead of the site's price. Plugin 2.1.1+. */
  itemPrices: boolean;
  /** False when the order is sent before anyone called (landing page "send right away"). */
  callConfirmed: boolean;
};

export function wooJob(lead: LeadRecord): WooJob {
  return {
    leadId: lead.id,
    name: lead.customerName,
    phone: lead.phoneNormalized ?? lead.phoneRaw ?? "",
    address: lead.address,
    district: lead.district,
    isDhaka: lead.isDhaka,
    items: lead.cartItems,
    shipping: lead.shippingCost,
    total: lead.cartValue,
    advancePaid: lead.advanceTrxId && lead.advanceRequired > 0 ? lead.advanceRequired : 0,
    advanceTrxId: lead.advanceTrxId,
    note: lead.callNote,
    // Landing pages and orders typed in the panel carry the agreed price, not the site's list price.
    itemPrices: lead.source === "landing" || lead.source === "manual" || lead.source === "paste",
    callConfirmed: lead.callStatus === "confirmed",
  };
}

/** Why this lead can't become a Woo order, or null if it can. */
export function wooOrderBlocker(store: StoreRecord, lead: LeadRecord): string | null {
  if (!store.pluginVersion && !store.shopifyDomain) return "WordPress plugin যুক্ত নেই। কানেকশন হাব থেকে plugin লাগান।";
  if (lead.status === "blocked") return "ব্লক করা লিড থেকে অর্ডার বানানো যায় না।";
  // The buyer finished checkout on the site: the order is already in WooCommerce, don't make a second one.
  if (lead.externalOrderId) return `এই অর্ডারটা আগে থেকেই আপনার ওয়েবসাইটে আছে (#${lead.externalOrderId}), নতুন করে বানাতে হবে না।`;
  if (!lead.cartItems.length) return "এই লিডে কোন পণ্য সেটা লেখা নেই, তাই WooCommerce অর্ডার বানানো যাবে না। শুধু ওয়েবসাইটের চেকআউট থেকে আসা লিডে পণ্যসহ আসে।";
  if (!lead.phoneNormalized) return "লিডে সঠিক ফোন নম্বর নেই।";
  return null;
}

function signedHeaders(apiKey: string, body: string): Record<string, string> {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", apiKey).update(`${timestamp}.${body}`).digest("hex");
  return { "Content-Type": "application/json", "X-SalesRescue-Timestamp": timestamp, "X-SalesRescue-Signature": signature };
}

/** Only public sites in production: a key holder must not make us call internal addresses. */
export function pushableSite(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const host = parsed.hostname.toLowerCase();
    const internal =
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.startsWith("[") ||
      !host.includes(".");
    if (internal && process.env.NODE_ENV === "production" && process.env.SALESRESCUE_ALLOW_LOCAL_PUSH !== "1") return null;
    return `${parsed.origin}${parsed.pathname.replace(/\/$/, "")}`;
  } catch {
    return null;
  }
}

export async function markWooCreated(storeId: string, leadId: string, orderId: string, orderNumber: string): Promise<void> {
  await getSql().query(
    `UPDATE leads SET wc_order_state = 'created', wc_order_id = $3, wc_order_number = $4, wc_order_error = NULL,
       external_order_id = COALESCE(external_order_id, $4),
       status = CASE WHEN status IN ('incomplete', 'ordered') THEN ${PLACED_STATUS_SQL} ELSE status END,
       sms_status = CASE WHEN sms_status = 'pending' THEN 'skipped' ELSE sms_status END,
       updated_at = now()
     WHERE id = $2 AND store_id = $1`,
    [storeId, leadId, orderId.slice(0, 40), orderNumber.slice(0, 40)],
  );
}

export async function markWooFailed(storeId: string, leadId: string, error: string): Promise<void> {
  await getSql().query(
    `UPDATE leads SET wc_order_state = 'failed', wc_order_error = $3, updated_at = now() WHERE id = $2 AND store_id = $1 AND wc_order_state <> 'created'`,
    [storeId, leadId, error.slice(0, 300)],
  );
}

async function pushJob(store: StoreRecord, job: WooJob): Promise<"created" | "failed" | "queued"> {
  const site = pushableSite(store.pluginSiteUrl);
  if (!site) return "queued";
  const body = JSON.stringify(job);
  try {
    const response = await fetch(`${site}/?rest_route=/salesrescue/v1/order`, {
      method: "POST",
      headers: signedHeaders(store.apiKey, body),
      body,
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
      redirect: "follow",
    });
    const data = (await response.json().catch(() => ({}))) as { ok?: boolean; orderId?: unknown; orderNumber?: unknown; error?: unknown };
    if (response.ok && data.ok && data.orderId) {
      await markWooCreated(store.id, job.leadId, String(data.orderId), String(data.orderNumber ?? data.orderId));
      return "created";
    }
    if (response.status === 422 && typeof data.error === "string") {
      // The shop's site refused the order itself (e.g. a product was deleted): say why, don't retry.
      await markWooFailed(store.id, job.leadId, data.error);
      return "failed";
    }
  } catch {
    // Site down, slow or blocking us: the plugin's own check-in will pick the job up.
  }
  return "queued";
}

/** Shops without our plugin but with Shopify connected: the order is made in Shopify directly. */
async function pushShopify(store: StoreRecord, job: WooJob): Promise<"created" | "failed"> {
  try {
    const order = await createShopifyOrder(store.id, job);
    await markWooCreated(store.id, job.leadId, order.orderId, order.orderNumber);
    return "created";
  } catch (error) {
    await markWooFailed(store.id, job.leadId, error instanceof Error ? error.message : "Shopify অর্ডার বানানো যায়নি।");
    return "failed";
  }
}

export type WooOrderResult = { state: "created" | "queued" | "failed"; lead: LeadRecord | null };

/** Queue the order (once) and try to create it right away. */
export async function requestWooOrder(store: StoreRecord, leadId: string): Promise<WooOrderResult> {
  const lead = await findLead(store.id, leadId);
  if (!lead) throw new HttpError(404, "লিডটি পাওয়া যায়নি।");
  if (lead.wcOrderState === "created") return { state: "created", lead };
  const blocker = wooOrderBlocker(store, lead);
  if (blocker) throw new HttpError(422, blocker);
  const queued = await getSql().query(
    `UPDATE leads SET wc_order_state = 'queued', wc_order_error = NULL, wc_order_requested_at = now(), updated_at = now()
     WHERE id = $2 AND store_id = $1 AND (wc_order_state IS NULL OR wc_order_state = 'failed'
       OR (wc_order_state = 'queued' AND wc_order_requested_at < now() - interval '30 seconds'))
     RETURNING id`,
    [store.id, lead.id],
  );
  if (!queued.length) return { state: "queued", lead };
  const state = store.pluginVersion ? await pushJob(store, wooJob(lead)) : await pushShopify(store, wooJob(lead));
  return { state, lead: await findLead(store.id, lead.id) };
}

/** Jobs the plugin should create on its next check-in. */
export async function pendingWooJobs(storeId: string): Promise<WooJob[]> {
  const rows = await getSql().query(
    `SELECT id FROM leads WHERE store_id = $1 AND wc_order_state = 'queued' AND wc_order_requested_at > now() - interval '7 days'
     ORDER BY wc_order_requested_at LIMIT 10`,
    [storeId],
  );
  const jobs: WooJob[] = [];
  for (const row of rows as { id: string }[]) {
    const lead = await findLead(storeId, String(row.id));
    if (lead && lead.cartItems.length) jobs.push(wooJob(lead));
  }
  return jobs;
}
