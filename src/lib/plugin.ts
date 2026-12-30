import { dhakaFromText } from "@/lib/message-parse";
import { storeIsServed } from "@/lib/billing";
import { getSql } from "@/lib/db";
import { HttpError, textField } from "@/lib/http";
import { PLACED_STATUS_SQL, revealQuietLeads, upsertLead, type LeadDraft } from "@/lib/leads";
import { findStoreByApiKey, type StoreRecord } from "@/lib/stores";
import { dhakaTodayKey } from "@/lib/overview-series";

/** Version of the WordPress plugin zip served from the dashboard. */
export const PLUGIN_VERSION = "2.4.1";
export const PLUGIN_ZIP_PATH = "/downloads/salesrescue-for-woocommerce.zip";

/** Risk checks one shop's plugin may run in an hour (each checkout submit is one). */
const RISK_CHECKS_PER_HOUR = 600;

/** The shop behind a plugin request. The plugin sends its API key in a header. */
export async function requirePluginStore(request: Request, body: Record<string, unknown> = {}): Promise<StoreRecord> {
  const key = textField(request.headers.get("x-salesrescue-key") ?? body.apiKey, 160);
  if (!key) throw new HttpError(401, "API কী সঠিক নয়।");
  const store = await findStoreByApiKey(key);
  if (!store) throw new HttpError(401, "API কী সঠিক নয়।");
  const version = textField(request.headers.get("x-salesrescue-plugin"), 20) || null;
  const siteRaw = textField(request.headers.get("x-salesrescue-site"), 300);
  const site = /^https?:\/\/[^\s]+$/i.test(siteRaw) ? siteRaw.replace(/\/$/, "") : null;
  try {
    await getSql().query(
      `UPDATE stores SET plugin_seen_at = now(), plugin_version = COALESCE($2, plugin_version),
         plugin_site_url = COALESCE($3, plugin_site_url)
       WHERE id = $1 AND (plugin_seen_at IS NULL OR plugin_seen_at < now() - interval '10 minutes'
                          OR plugin_version IS DISTINCT FROM COALESCE($2, plugin_version)
                          OR plugin_site_url IS DISTINCT FROM COALESCE($3, plugin_site_url))`,
      [store.id, version, site],
    );
  } catch {
    // Seen-at is only for the admin's health view; never fail the request over it.
  }
  return store;
}

export async function reservePluginRiskCheck(storeId: string): Promise<boolean> {
  const hour = `${dhakaTodayKey()}:${new Date().getUTCHours()}`;
  const rows = await getSql().query(
    `INSERT INTO public_rate_limits (ip_hash, day_key, count)
     VALUES ($1, $2, 1)
     ON CONFLICT (ip_hash, day_key)
     DO UPDATE SET count = public_rate_limits.count + 1
     WHERE public_rate_limits.count < $3
     RETURNING count`,
    [`plugin-risk:${storeId}`, hour, RISK_CHECKS_PER_HOUR],
  );
  return Array.isArray(rows) && rows.length > 0;
}

export function storeActive(store: StoreRecord): boolean {
  return storeIsServed(store);
}

/** Dhaka or not, from WooCommerce's billing state code and city. */
export function isDhakaAddress(state: string, city: string, address = ""): boolean {
  if (state.toUpperCase() === "BD-13" || /^dhaka$/i.test(state.trim())) return true;
  // Any other state code is another district.
  if (/^BD-\d+$/i.test(state.trim())) return false;
  // Otherwise read the district from what was written (all 64 districts, Bangla or English, and Dhaka areas).
  return dhakaFromText(state, city, address);
}

/** The newest incomplete lead for this phone in the last 30 minutes (the checkout being filled in now). */
export async function currentCheckoutLeadId(storeId: string, phone: string): Promise<string | undefined> {
  const rows = await getSql().query(
    `SELECT id FROM leads WHERE store_id = $1 AND phone_normalized = $2 AND status = 'incomplete'
       AND created_at >= now() - interval '30 minutes' ORDER BY created_at DESC LIMIT 1`,
    [storeId, phone],
  );
  const row = rows[0] as { id?: string } | undefined;
  return row?.id ? String(row.id) : undefined;
}

/** WooCommerce order states that count as a placed order. */
export const ACTIVE_ORDER_STATUSES = new Set(["processing", "on-hold", "completed"]);
/** States that are not an order yet; ignored entirely. */
export const IGNORED_ORDER_STATUSES = new Set(["pending", "checkout-draft", "auto-draft", "trash"]);

export type PluginOrder = {
  orderId: string;
  status: string;
  draft: LeadDraft;
  /** Set when SalesRescue asked the plugin to create this order from a lead. */
  leadId?: string | null;
  /** The shop edited the order (address, name…) without changing its status: update a known lead only. */
  editOnly?: boolean;
};

/**
 * Records a WooCommerce order. A placed order turns this phone's open checkout into a recovered
 * order (or adds a new ordered lead); later status changes (completed, cancelled, refunded,
 * returned…) are stored on the same lead.
 */
export async function syncPluginOrder(
  store: StoreRecord,
  order: PluginOrder,
): Promise<{ action: "recovered" | "created" | "status" | "ignored"; leadId?: string }> {
  const sql = getSql();
  const { draft, status, orderId } = order;
  if (IGNORED_ORDER_STATUSES.has(status)) return { action: "ignored" };

  // The shop may fix the buyer's name or address in WooCommerce: copy it onto the lead, as long as
  // no parcel was booked yet (a booked parcel keeps the address the courier already has).
  const known = await sql.query(
    `UPDATE leads SET external_status = $3, updated_at = now(),
       advance_trx_id = COALESCE(advance_trx_id, $4),
       customer_name = CASE WHEN courier_consignment_id IS NULL AND $5::text IS NOT NULL THEN $5 ELSE customer_name END,
       address = CASE WHEN courier_consignment_id IS NULL AND $6::text IS NOT NULL THEN $6 ELSE address END,
       district = CASE WHEN courier_consignment_id IS NULL AND $6::text IS NOT NULL THEN COALESCE($7, district) ELSE district END,
       is_dhaka = CASE WHEN courier_consignment_id IS NULL AND $6::text IS NOT NULL THEN $8 ELSE is_dhaka END
     WHERE store_id = $1 AND external_order_id = $2 RETURNING id`,
    [store.id, orderId, status, draft.advanceTrxId, draft.customerName, draft.address, draft.district, draft.isDhaka],
  );
  if (known.length) return { action: "status", leadId: String((known[0] as { id: string }).id) };
  if (order.editOnly) return { action: "ignored" };
  if (!ACTIVE_ORDER_STATUSES.has(status)) return { action: "ignored" };

  if (order.leadId) {
    // An order SalesRescue itself asked the plugin to create: tie it to that lead, never a new one.
    const linked = await sql.query(
      `UPDATE leads SET status = CASE WHEN status IN ('incomplete', 'ordered') THEN ${PLACED_STATUS_SQL} ELSE status END,
         external_order_id = $3, external_status = $4,
         sms_status = CASE WHEN sms_status = 'pending' THEN 'skipped' ELSE sms_status END, updated_at = now()
       WHERE id = $2::uuid AND store_id = $1 RETURNING id`,
      [store.id, order.leadId, orderId, status],
    ).catch(() => []);
    if (linked.length) {
      await revealQuietLeads(store.id).catch(() => 0);
      return { action: "recovered", leadId: order.leadId };
    }
  }

  const recovered = await sql.query(
    `UPDATE leads SET
       status = ${PLACED_STATUS_SQL},
       external_order_id = $3,
       external_status = $4,
       cart_value = CASE WHEN $5::int > 0 THEN $5::int ELSE cart_value END,
       customer_name = COALESCE(customer_name, $6),
       address = COALESCE(address, $7),
       district = COALESCE($10, district),
       is_dhaka = $11,
       product_summary = COALESCE($8, product_summary),
       advance_trx_id = COALESCE($9, advance_trx_id),
       sms_status = CASE WHEN sms_status = 'pending' THEN 'skipped' ELSE sms_status END,
       updated_at = now()
     WHERE id = (
       SELECT id FROM leads WHERE store_id = $1 AND phone_normalized = $2 AND status = 'incomplete'
         AND created_at >= now() - interval '7 days' ORDER BY created_at DESC LIMIT 1
     )
     RETURNING id`,
    [store.id, draft.phoneNormalized, orderId, status, draft.cartValue, draft.customerName, draft.address, draft.productSummary, draft.advanceTrxId, draft.district, draft.isDhaka],
  );
  if (recovered.length) {
    // Close any older open checkouts for the same phone so they get no SMS.
    await sql.query(
      `UPDATE leads SET status = ${PLACED_STATUS_SQL}, sms_status = CASE WHEN sms_status = 'pending' THEN 'skipped' ELSE sms_status END, updated_at = now()
       WHERE store_id = $1 AND phone_normalized = $2 AND status = 'incomplete' AND created_at >= now() - interval '7 days'`,
      [store.id, draft.phoneNormalized],
    );
    // A checkout still hidden from the panel shows now, with a "new order" alert.
    await revealQuietLeads(store.id).catch(() => 0);
    return { action: "recovered", leadId: String((recovered[0] as { id: string }).id) };
  }

  const saved = await upsertLead(store, { ...draft, status: "ordered", externalOrderId: orderId });
  await sql.query(`UPDATE leads SET external_status = $2 WHERE id = $1`, [saved.lead.id, status]);
  return { action: "created", leadId: saved.lead.id };
}
