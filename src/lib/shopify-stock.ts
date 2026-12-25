import "server-only";

import { getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { openToken, sealToken } from "@/lib/messenger";
import { ackStockMoves, pendingStockMoves, saveSiteCatalog } from "@/lib/stock-sync";

/**
 * Shopify stock sync, run by SalesRescue itself (Shopify has no plugin of ours). The shop gives an
 * app's Admin API access token, or the app's Client ID and Client secret (apps made in the Dev
 * Dashboard), with read_products, read_inventory, write_inventory and read_locations.
 * Not yet tried on a real Shopify store.
 */

const API_VERSION = "2026-10";
const CATALOG_EVERY_MS = 10 * 60 * 1000;

type Credentials = { token?: string; clientId?: string; clientSecret?: string };
const tokenCache = new Map<string, { token: string; until: number }>();

export function cleanShopDomain(raw: unknown): string {
  const text = String(raw ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  const domain = text.endsWith(".myshopify.com") ? text : text ? `${text}.myshopify.com` : "";
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(domain)) {
    throw new HttpError(400, "Shopify-র ঠিকানা দিন, যেমন: your-shop.myshopify.com");
  }
  return domain;
}

export async function accessToken(domain: string, creds: Credentials): Promise<string> {
  if (creds.token) return creds.token;
  if (!creds.clientId || !creds.clientSecret) throw new HttpError(400, "Shopify-র অ্যাক্সেস টোকেন দিন।");
  const cached = tokenCache.get(domain);
  if (cached && cached.until > Date.now()) return cached.token;
  const response = await fetch(`https://${domain}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: creds.clientId, client_secret: creds.clientSecret }),
    signal: AbortSignal.timeout(15000),
  }).catch(() => null);
  const data = response ? ((await response.json().catch(() => ({}))) as { access_token?: string; expires_in?: number }) : {};
  if (!response?.ok || !data.access_token) throw new HttpError(400, "Shopify Client ID বা Secret মেলেনি। অ্যাপের পাতা থেকে আবার কপি করুন।");
  tokenCache.set(domain, { token: data.access_token, until: Date.now() + Math.max(60, (data.expires_in ?? 3600) - 300) * 1000 });
  return data.access_token;
}

export async function graphql<T>(domain: string, token: string, query: string, variables: Record<string, unknown> = {}): Promise<{ data?: T; errors?: string }> {
  const response = await fetch(`https://${domain}/admin/api/${API_VERSION}/graphql.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": token },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(20000),
  }).catch(() => null);
  if (!response) return { errors: "Shopify-তে পৌঁছানো যায়নি।" };
  if (response.status === 401 || response.status === 403) return { errors: "Shopify টোকেন কাজ করছে না, বা অ্যাপে দরকারি অনুমতি নেই।" };
  const body = (await response.json().catch(() => ({}))) as { data?: T; errors?: { message?: string }[] | string };
  const errors = Array.isArray(body.errors) ? body.errors.map((e) => e.message ?? "").join("; ") : body.errors;
  return { data: body.data, errors: errors || (response.ok ? undefined : `HTTP ${response.status}`) };
}

export async function loadCreds(storeId: string): Promise<{ domain: string; creds: Credentials; locationId: string | null } | null> {
  const rows = (await getSql().query(`SELECT shopify_domain, shopify_token, shopify_location_id FROM stores WHERE id = $1`, [storeId])) as {
    shopify_domain: string | null;
    shopify_token: string | null;
    shopify_location_id: string | null;
  }[];
  const row = rows[0];
  if (!row?.shopify_domain || !row.shopify_token) return null;
  try {
    return { domain: row.shopify_domain, creds: JSON.parse(openToken(row.shopify_token)) as Credentials, locationId: row.shopify_location_id };
  } catch {
    return null;
  }
}

/** Checks the keys, picks the shop's first active location and saves everything (token sealed). */
export async function connectShopify(storeId: string, input: { domain: unknown; token?: unknown; clientId?: unknown; clientSecret?: unknown }): Promise<string> {
  const domain = cleanShopDomain(input.domain);
  const creds: Credentials = {};
  const token = String(input.token ?? "").trim();
  if (token) creds.token = token.slice(0, 200);
  else {
    creds.clientId = String(input.clientId ?? "").trim().slice(0, 200);
    creds.clientSecret = String(input.clientSecret ?? "").trim().slice(0, 200);
  }
  tokenCache.delete(domain);
  const access = await accessToken(domain, creds);
  const answer = await graphql<{ shop: { name: string }; locations: { nodes: { id: string; isActive: boolean }[] } }>(
    domain,
    access,
    `{ shop { name } locations(first: 10) { nodes { id isActive } } }`,
  );
  if (!answer.data?.shop) throw new HttpError(400, answer.errors || "Shopify-তে যুক্ত হওয়া যায়নি।");
  const location = answer.data.locations?.nodes?.find((l) => l.isActive) ?? answer.data.locations?.nodes?.[0];
  if (!location) throw new HttpError(400, "Shopify-তে কোনো লোকেশন পাওয়া যায়নি (read_locations অনুমতি আছে কি?)।");
  await getSql().query(`UPDATE stores SET shopify_domain = $2, shopify_token = $3, shopify_location_id = $4, stock_catalog_at = NULL,
       stock_sync_since = CASE WHEN stock_sync THEN stock_sync_since ELSE now() END, stock_sync = true WHERE id = $1`, [
    storeId,
    domain,
    sealToken(JSON.stringify(creds)),
    location.id,
  ]);
  await syncShopifyStock(storeId, true).catch((error) => console.error("[shopify] first sync", error));
  return answer.data.shop.name;
}

export async function disconnectShopify(storeId: string): Promise<void> {
  await getSql().query(`UPDATE stores SET shopify_domain = NULL, shopify_token = NULL, shopify_location_id = NULL WHERE id = $1`, [storeId]);
}

type VariantPage = {
  productVariants: {
    nodes: { title: string; sku: string | null; inventoryQuantity: number | null; product: { title: string }; inventoryItem: { id: string; tracked: boolean } }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  };
};

async function fetchCatalog(domain: string, token: string) {
  const products: { id: string; name: string; sku: string | null; stock: number | null }[] = [];
  let after: string | null = null;
  for (let page = 0; page < 12; page += 1) {
    const answer: { data?: VariantPage; errors?: string } = await graphql<VariantPage>(
      domain,
      token,
      `query($after: String) { productVariants(first: 250, after: $after) {
         nodes { title sku inventoryQuantity product { title } inventoryItem { id tracked } }
         pageInfo { hasNextPage endCursor } } }`,
      { after },
    );
    if (!answer.data) throw new Error(answer.errors || "catalog failed");
    for (const v of answer.data.productVariants.nodes) {
      if (!v.inventoryItem?.tracked) continue;
      const name = v.title && v.title !== "Default Title" ? `${v.product.title} - ${v.title}` : v.product.title;
      products.push({ id: v.inventoryItem.id, name, sku: v.sku, stock: v.inventoryQuantity });
    }
    if (!answer.data.productVariants.pageInfo.hasNextPage) break;
    after = answer.data.productVariants.pageInfo.endCursor;
  }
  return products;
}

/**
 * Changes one item's stock at the shop's location. Newer API versions want the current quantity
 * (changeFromQuantity) and an idempotency key; older ones reject them, so the call adapts.
 */
async function adjust(domain: string, token: string, locationId: string, itemId: string, delta: number, key: string): Promise<{ ok: boolean; error?: string; stock?: number }> {
  const level = await graphql<{ inventoryItem: { inventoryLevel: { quantities: { quantity: number }[] } | null } | null }>(
    domain,
    token,
    `query($id: ID!, $loc: ID!) { inventoryItem(id: $id) { inventoryLevel(locationId: $loc) { quantities(names: ["available"]) { quantity } } } }`,
    { id: itemId, loc: locationId },
  );
  const current = level.data?.inventoryItem?.inventoryLevel?.quantities?.[0]?.quantity;
  if (current === undefined) return { ok: false, error: level.errors || "এই পণ্যটা Shopify-র লোকেশনে নেই।" };
  let withFrom = true;
  let withKey = true;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const change = `{ inventoryItemId: $item, locationId: $loc, delta: $delta${withFrom ? ", changeFromQuantity: $from" : ""} }`;
    const directive = withKey ? ` @idempotent(key: $key)` : "";
    const vars = `$item: ID!, $loc: ID!, $delta: Int!${withFrom ? ", $from: Int!" : ""}${withKey ? ", $key: String!" : ""}`;
    const answer = await graphql<{ inventoryAdjustQuantities: { userErrors: { message: string }[] } }>(
      domain,
      token,
      `mutation(${vars}) { inventoryAdjustQuantities(input: { reason: "correction", name: "available", changes: [${change}] })${directive} { userErrors { message } } }`,
      { item: itemId, loc: locationId, delta, ...(withFrom ? { from: current } : {}), ...(withKey ? { key } : {}) },
    );
    const text = answer.errors ?? "";
    if (text) {
      if (withKey && /idempotent/i.test(text)) {
        withKey = false;
        continue;
      }
      if (withFrom && /changeFromQuantity/i.test(text)) {
        withFrom = false;
        continue;
      }
      return { ok: false, error: text.slice(0, 300) };
    }
    const userErrors = answer.data?.inventoryAdjustQuantities?.userErrors ?? [];
    if (userErrors.length) return { ok: false, error: userErrors.map((e) => e.message).join("; ").slice(0, 300) };
    return { ok: true, stock: current + delta };
  }
  return { ok: false, error: "Shopify স্টক বদলানো যায়নি।" };
}

/** Refreshes the product copy (every 10 minutes at most) and applies waiting moves. */
export async function syncShopifyStock(storeId: string, force = false): Promise<void> {
  const conn = await loadCreds(storeId);
  if (!conn?.locationId) return;
  const token = await accessToken(conn.domain, conn.creds);
  const rows = (await getSql().query(`SELECT stock_catalog_at, stock_sync FROM stores WHERE id = $1`, [storeId])) as {
    stock_catalog_at: string | null;
    stock_sync: boolean;
  }[];
  const last = rows[0]?.stock_catalog_at ? new Date(rows[0].stock_catalog_at).getTime() : 0;
  if (force || Date.now() - last > CATALOG_EVERY_MS) {
    await saveSiteCatalog(storeId, await fetchCatalog(conn.domain, token));
  }
  if (!rows[0]?.stock_sync) return;
  const moves = await pendingStockMoves(storeId);
  const results = [];
  for (const move of moves) {
    const result = await adjust(conn.domain, token, conn.locationId, move.productId, move.qty, move.id);
    results.push({ id: move.id, ...result });
  }
  if (results.length) await ackStockMoves(storeId, results);
}

const lastRun = new Map<string, number>();

/** From the panel's live poll: at most every 2 minutes per shop, and only when Shopify is connected. */
export async function syncShopifyStockSoon(storeId: string): Promise<void> {
  const now = Date.now();
  if ((lastRun.get(storeId) ?? 0) > now - 2 * 60 * 1000) return;
  lastRun.set(storeId, now);
  await syncShopifyStock(storeId);
}
