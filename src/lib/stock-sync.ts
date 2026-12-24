import "server-only";

import { getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { matchProduct, orderItems } from "@/lib/stock";
import type { StoreRecord } from "@/lib/stores";

/**
 * Stock sync for shops with a website. The website's stock is the main stock: SalesRescue keeps a
 * copy of its products and queues a move for every order the website doesn't know about.
 *
 * Orders that came from the website itself (plugin, Shopify/custom script, webhook) are skipped:
 * the website already took them out of stock. So are orders SalesRescue turned into a WooCommerce
 * order (wc_order_id), because WooCommerce reduces stock for those itself.
 */

/** Lead sources that are the website's own orders. */
const WEBSITE_SOURCES = ["woocommerce", "snippet", "webhook", "shopify", "custom", "test"];
export const MAX_SITE_PRODUCTS = 3000;
/**
 * Shops that signed up from this day get the sync on as soon as their website connects. Older
 * shops may have been fixing website stock by hand for Facebook orders, so they are asked once.
 */
const AUTO_SYNC_FROM = "2026-12-25";
const MOVES_PER_PULL = 50;

export type SiteProduct = { id: string; name: string; sku: string | null; stock: number | null };

export type StockSyncView = {
  enabled: boolean;
  since: string | null;
  catalogAt: string | null;
  lowAlert: number;
  products: (SiteProduct & { low: boolean })[];
  pending: number;
  failed: { name: string; error: string | null; at: string }[];
  unmatched: { names: string; at: string }[];
  recent: { name: string; qty: number; kind: string; at: string }[];
  shopifyDomain: string | null;
  /** The website is connected but the shop hasn't said OK yet (shops from before auto-sync). */
  ask: boolean;
};

export function storeHasWebsite(store: Pick<StoreRecord, "platforms" | "platform">): boolean {
  const list: string[] = store.platforms?.length ? store.platforms : [store.platform];
  return list.some((p) => p === "woocommerce" || p === "shopify" || p === "custom");
}

function cleanInt(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Math.round(Number(value));
  return Number.isFinite(n) && Math.abs(n) <= 10_000_000 ? n : null;
}

/** The website's full product list (replaces the previous copy). */
export async function saveSiteCatalog(storeId: string, raw: unknown): Promise<number> {
  if (!Array.isArray(raw)) throw new HttpError(400, "products list missing");
  const rows = raw
    .slice(0, MAX_SITE_PRODUCTS)
    .map((item) => {
      const p = (item ?? {}) as Record<string, unknown>;
      const id = String(p.id ?? "").trim().slice(0, 120);
      const name = String(p.name ?? "").trim().replace(/\s+/g, " ").slice(0, 200);
      const sku = String(p.sku ?? "").trim().slice(0, 80) || null;
      return { id, name, sku, stock: cleanInt(p.stock) };
    })
    .filter((p) => p.id && p.name);
  const sql = getSql();
  const started = new Date().toISOString();
  // Batches of 200 keep each statement small.
  for (let i = 0; i < rows.length; i += 200) {
    const batch = rows.slice(i, i + 200);
    await sql.query(
      `INSERT INTO site_products (store_id, external_id, name, sku, stock, updated_at)
       SELECT $1, x.id, x.name, x.sku, x.stock, now()
         FROM jsonb_to_recordset($2::jsonb) AS x(id text, name text, sku text, stock int)
       ON CONFLICT (store_id, external_id) DO UPDATE SET name = EXCLUDED.name, sku = EXCLUDED.sku, stock = EXCLUDED.stock, updated_at = now()`,
      [storeId, JSON.stringify(batch)],
    );
  }
  await sql.query(`DELETE FROM site_products WHERE store_id = $1 AND updated_at < $2`, [storeId, started]);
  await sql.query(
    `UPDATE stores SET stock_catalog_at = now(),
            stock_sync = stock_sync OR (stock_catalog_at IS NULL AND created_at >= $2::date),
            stock_sync_since = CASE WHEN NOT stock_sync AND stock_catalog_at IS NULL AND created_at >= $2::date THEN now() ELSE stock_sync_since END
      WHERE id = $1`,
    [storeId, AUTO_SYNC_FROM],
  );
  return rows.length;
}

function keysOf(name: string, sku: string | null): string[] {
  const norm = (v: string) => v.toLowerCase().normalize("NFC").replace(/[\s\-_.]+/g, "");
  const keys = [norm(name)];
  // "Saree - Red" (a variation) also answers to its parent name only when nothing more exact exists.
  if (sku) keys.push(norm(sku));
  return keys.filter((k) => k.length >= 2);
}

/**
 * Queues moves for orders booked since the sync was turned on: "sold" for each matched product,
 * "returned" once a sold parcel comes back. Safe to run often: each move exists once.
 */
export async function planStockMoves(storeId: string): Promise<void> {
  const sql = getSql();
  const store = (await sql.query(`SELECT stock_sync, stock_sync_since FROM stores WHERE id = $1`, [storeId])) as {
    stock_sync: boolean;
    stock_sync_since: string | null;
  }[];
  if (!store[0]?.stock_sync || !store[0].stock_sync_since) return;
  const products = (await sql.query(`SELECT external_id, name, sku FROM site_products WHERE store_id = $1`, [storeId])) as {
    external_id: string;
    name: string;
    sku: string | null;
  }[];
  if (!products.length) return;
  const index = products.map((p) => ({ id: p.external_id, keys: keysOf(p.name, p.sku) }));
  const names = new Map(products.map((p) => [p.external_id, p.name]));

  // Booked orders not from the website that have no moves yet.
  const leads = (await sql.query(
    `SELECT l.id, l.product_summary FROM leads l
      WHERE l.store_id = $1 AND l.product_summary IS NOT NULL AND l.wc_order_id IS NULL
        AND COALESCE(l.source, '') <> ALL($3::text[])
        AND (l.courier_consignment_id IS NOT NULL OR l.courier_status = 'sent_elsewhere')
        AND COALESCE(l.courier_booked_at, l.courier_status_at) >= $2
        AND NOT EXISTS (SELECT 1 FROM stock_moves m WHERE m.lead_id = l.id AND m.kind IN ('sold', 'unmatched'))
      ORDER BY COALESCE(l.courier_booked_at, l.courier_status_at) LIMIT 200`,
    [storeId, store[0].stock_sync_since, WEBSITE_SOURCES],
  )) as { id: string; product_summary: string }[];
  for (const lead of leads) {
    const sold = new Map<string, number>();
    const missing: string[] = [];
    for (const item of orderItems(lead.product_summary)) {
      const id = matchProduct(item.name, index);
      if (id) sold.set(id, (sold.get(id) ?? 0) + item.qty);
      else missing.push(item.name);
    }
    for (const [id, qty] of sold) {
      await sql.query(
        `INSERT INTO stock_moves (store_id, lead_id, external_id, name, qty, kind) VALUES ($1, $2, $3, $4, $5, 'sold')
         ON CONFLICT (lead_id, external_id, kind) DO NOTHING`,
        [storeId, lead.id, id, names.get(id) ?? id, -qty],
      );
    }
    if (missing.length || !sold.size) {
      await sql.query(
        `INSERT INTO stock_moves (store_id, lead_id, external_id, name, qty, kind, status) VALUES ($1, $2, '', $3, 0, 'unmatched', 'unmatched')
         ON CONFLICT (lead_id, external_id, kind) DO NOTHING`,
        [storeId, lead.id, (missing.length ? missing : [lead.product_summary]).join(", ").slice(0, 300)],
      );
    }
  }

  // Returned parcels: put back what was taken out (only moves the website applied).
  await sql.query(
    `INSERT INTO stock_moves (store_id, lead_id, external_id, name, qty, kind)
     SELECT m.store_id, m.lead_id, m.external_id, m.name, -m.qty, 'returned'
       FROM stock_moves m JOIN leads l ON l.id = m.lead_id
      WHERE m.store_id = $1 AND m.kind = 'sold' AND m.status = 'done' AND l.courier_status = 'cancelled'
     ON CONFLICT (lead_id, external_id, kind) DO NOTHING`,
    [storeId],
  );
}

export type StockMove = { id: string; productId: string; name: string; qty: number; kind: string };

/** Moves waiting for the website, oldest first. */
export async function pendingStockMoves(storeId: string): Promise<StockMove[]> {
  await planStockMoves(storeId);
  const rows = (await getSql().query(
    `SELECT id, external_id, name, qty, kind FROM stock_moves
      WHERE store_id = $1 AND status = 'pending' ORDER BY created_at LIMIT $2`,
    [storeId, MOVES_PER_PULL],
  )) as { id: string; external_id: string; name: string; qty: number; kind: string }[];
  return rows.map((r) => ({ id: r.id, productId: r.external_id, name: r.name, qty: r.qty, kind: r.kind }));
}

/** The website's answer for each move: applied (with the new stock) or failed. */
export async function ackStockMoves(storeId: string, raw: unknown): Promise<number> {
  if (!Array.isArray(raw)) return 0;
  const sql = getSql();
  let done = 0;
  for (const item of raw.slice(0, 200)) {
    const r = (item ?? {}) as Record<string, unknown>;
    const id = String(r.id ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(id)) continue;
    const ok = r.ok === true;
    const rows = (await sql.query(
      `UPDATE stock_moves SET status = $3, error = $4, done_at = now()
        WHERE id = $1 AND store_id = $2 AND status = 'pending' RETURNING external_id`,
      [id, storeId, ok ? "done" : "failed", ok ? null : String(r.error ?? "").slice(0, 300) || "failed"],
    )) as { external_id: string }[];
    const stock = cleanInt(r.stock);
    if (rows[0] && ok && stock !== null) {
      await sql.query(`UPDATE site_products SET stock = $3, updated_at = now() WHERE store_id = $1 AND external_id = $2`, [
        storeId,
        rows[0].external_id,
        stock,
      ]);
    }
    if (rows[0]) done += 1;
  }
  return done;
}

export async function setStockSync(storeId: string, on: boolean, lowAlert?: unknown): Promise<void> {
  const sql = getSql();
  // Turning it on starts from now: older orders were already handled by hand.
  await sql.query(
    `UPDATE stores SET stock_sync = $2,
            stock_sync_since = CASE WHEN $2 AND NOT stock_sync THEN now() ELSE stock_sync_since END,
            stock_low_alert = COALESCE($3, stock_low_alert)
      WHERE id = $1`,
    [storeId, on, lowAlert === undefined ? null : Math.max(0, Math.min(10000, Math.round(Number(lowAlert)) || 0))],
  );
}

/** Failed moves can be tried again (e.g. after a product was fixed on the website). */
export async function retryFailedMoves(storeId: string): Promise<void> {
  await getSql().query(`UPDATE stock_moves SET status = 'pending', error = NULL WHERE store_id = $1 AND status = 'failed'`, [storeId]);
}

export async function stockSyncView(storeId: string): Promise<StockSyncView> {
  const sql = getSql();
  const store = (await sql.query(
    `SELECT stock_sync, stock_sync_since, stock_catalog_at, stock_low_alert, shopify_domain FROM stores WHERE id = $1`,
    [storeId],
  )) as { stock_sync: boolean; stock_sync_since: string | null; stock_catalog_at: string | null; stock_low_alert: number; shopify_domain: string | null }[];
  const s = store[0];
  if (s?.stock_sync) await planStockMoves(storeId).catch((error) => console.error("[stock-sync] plan", error));
  const [products, counts, failed, unmatched, recent] = await Promise.all([
    sql.query(`SELECT external_id, name, sku, stock FROM site_products WHERE store_id = $1 ORDER BY stock NULLS LAST, lower(name) LIMIT 500`, [storeId]),
    sql.query(`SELECT count(*) FILTER (WHERE status = 'pending')::int AS pending FROM stock_moves WHERE store_id = $1`, [storeId]),
    sql.query(`SELECT name, error, created_at FROM stock_moves WHERE store_id = $1 AND status = 'failed' ORDER BY created_at DESC LIMIT 10`, [storeId]),
    sql.query(`SELECT name, created_at FROM stock_moves WHERE store_id = $1 AND status = 'unmatched' ORDER BY created_at DESC LIMIT 10`, [storeId]),
    sql.query(`SELECT name, qty, kind, done_at FROM stock_moves WHERE store_id = $1 AND status = 'done' ORDER BY done_at DESC LIMIT 10`, [storeId]),
  ]);
  const low = s?.stock_low_alert ?? 3;
  return {
    enabled: Boolean(s?.stock_sync),
    since: s?.stock_sync_since ?? null,
    catalogAt: s?.stock_catalog_at ?? null,
    lowAlert: low,
    products: (products as { external_id: string; name: string; sku: string | null; stock: number | null }[]).map((p) => ({
      id: p.external_id,
      name: p.name,
      sku: p.sku,
      stock: p.stock,
      low: p.stock !== null && p.stock <= low,
    })),
    pending: (counts as { pending: number }[])[0]?.pending ?? 0,
    failed: (failed as { name: string; error: string | null; created_at: string }[]).map((f) => ({ name: f.name, error: f.error, at: f.created_at })),
    unmatched: (unmatched as { name: string; created_at: string }[]).map((u) => ({ names: u.name, at: u.created_at })),
    recent: (recent as { name: string; qty: number; kind: string; done_at: string }[]).map((r) => ({ name: r.name, qty: r.qty, kind: r.kind, at: r.done_at })),
    shopifyDomain: s?.shopify_domain ?? null,
    ask: !s?.stock_sync && Boolean(s?.stock_catalog_at),
  };
}
