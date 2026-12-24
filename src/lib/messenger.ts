import "server-only";

import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";
import { storeIsServed } from "@/lib/billing";
import { getSql } from "@/lib/db";
import { upsertLead } from "@/lib/leads";
import { parseCustomerMessage } from "@/lib/message-parse";
import { findStoreById } from "@/lib/stores";

/**
 * Messenger auto-collect. A shop connects its Facebook page with Facebook Login; Meta then
 * sends every customer message to /api/messenger/webhook. When a phone number shows up in a
 * chat, it becomes a lead (risk-checked like any other) and the customer can get an auto-reply.
 *
 * Needs META_APP_ID and META_APP_SECRET (and META_WEBHOOK_VERIFY_TOKEN for the webhook setup).
 */

export const GRAPH_VERSION = process.env.META_GRAPH_VERSION || "v24.0";
const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;
export const MESSENGER_SCOPES = ["pages_show_list", "pages_messaging", "pages_manage_metadata", "business_management"];
const BUFFER_LIMIT = 3000;
/** A chat quiet for this long starts fresh: a new message later is a new order. */
const THREAD_RESET_HOURS = 48;

export const DEFAULT_AUTO_REPLY =
  "ধন্যবাদ! আপনার নম্বর পেয়েছি। আমাদের টিম শিগগিরই কল করে অর্ডার কনফার্ম করবে।";

export function messengerConfigured(): boolean {
  return Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET);
}

function appSecret(): string {
  const secret = process.env.META_APP_SECRET;
  if (!secret) throw new Error("META_APP_SECRET is not set");
  return secret;
}

// ── Page tokens are stored encrypted (key derived from SESSION_SECRET). ──

function tokenKey(): Buffer {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set");
  return Buffer.from(hkdfSync("sha256", secret, "salesrescue", "messenger-token-v1", 32));
}

export function sealToken(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", tokenKey(), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `v1:${iv.toString("base64")}:${cipher.getAuthTag().toString("base64")}:${body.toString("base64")}`;
}

export function openToken(sealed: string): string {
  const [version, iv, tag, body] = sealed.split(":");
  if (version !== "v1" || !iv || !tag || !body) throw new Error("bad sealed token");
  const decipher = createDecipheriv("aes-256-gcm", tokenKey(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64")), decipher.final()]).toString("utf8");
}

// ── OAuth state: binds the Facebook redirect to this shop and this browser. ──

export function signState(storeId: string, nonce: string): string {
  const expires = Date.now() + 15 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ s: storeId, n: nonce, e: expires })).toString("base64url");
  const mac = createHmac("sha256", tokenKey()).update(`fb-state:${payload}`).digest("base64url");
  return `${payload}.${mac}`;
}

export function readState(state: string): { storeId: string; nonce: string } | null {
  const [payload, mac] = state.split(".");
  if (!payload || !mac) return null;
  const expected = createHmac("sha256", tokenKey()).update(`fb-state:${payload}`).digest("base64url");
  const left = Buffer.from(mac);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { s?: string; n?: string; e?: number };
    if (!data.s || !data.n || !data.e || data.e < Date.now()) return null;
    return { storeId: data.s, nonce: data.n };
  } catch {
    return null;
  }
}

export function loginUrl(redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.META_APP_ID ?? "",
    redirect_uri: redirectUri,
    state,
    response_type: "code",
  });
  // Business apps use Facebook Login for Business: a saved configuration names the permissions.
  const configId = (process.env.META_LOGIN_CONFIG_ID ?? "").trim();
  if (configId) {
    params.set("config_id", configId);
    params.set("override_default_response_type", "true");
  } else {
    params.set("scope", MESSENGER_SCOPES.join(","));
  }
  return `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth?${params}`;
}

// ── Graph API ──

type GraphError = { error?: { message?: string; code?: number } };

export async function graph<T>(path: string, init?: { method?: string; params?: Record<string, string>; body?: unknown }): Promise<T> {
  const url = new URL(`${GRAPH}/${path.replace(/^\//, "")}`);
  for (const [key, value] of Object.entries(init?.params ?? {})) url.searchParams.set(key, value);
  const response = await fetch(url, {
    method: init?.method ?? "GET",
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  const data = (await response.json().catch(() => ({}))) as T & GraphError;
  if (!response.ok || data.error) {
    throw new Error(data.error?.message || `Facebook returned ${response.status}`);
  }
  return data;
}

/** Facebook Login code → long-lived user token → the pages this person manages, with page tokens. */
export async function pagesFromCode(code: string, redirectUri: string): Promise<{ id: string; name: string; token: string }[]> {
  const short = await graph<{ access_token: string }>("oauth/access_token", {
    params: { client_id: process.env.META_APP_ID ?? "", client_secret: appSecret(), redirect_uri: redirectUri, code },
  });
  const long = await graph<{ access_token: string }>("oauth/access_token", {
    params: {
      grant_type: "fb_exchange_token",
      client_id: process.env.META_APP_ID ?? "",
      client_secret: appSecret(),
      fb_exchange_token: short.access_token,
    },
  });
  type RawPage = { id: string; name?: string; access_token?: string };
  const token = long.access_token;
  const found = new Map<string, RawPage>();
  const add = (list: RawPage[] | undefined) => {
    for (const page of list ?? []) if (page.id && page.access_token && !found.has(page.id)) found.set(page.id, page);
  };
  const accounts = await graph<{ data?: RawPage[] }>("me/accounts", {
    params: { fields: "id,name,access_token", limit: "100", access_token: token },
  });
  add(accounts.data);
  if (found.size === 0) {
    // Pages owned by a Meta Business portfolio are not always in me/accounts; ask the businesses.
    const businesses = await graph<{ data?: { owned_pages?: { data?: RawPage[] }; client_pages?: { data?: RawPage[] } }[] }>(
      "me/businesses",
      { params: { fields: "owned_pages.limit(100){id,name,access_token},client_pages.limit(100){id,name,access_token}", limit: "50", access_token: token } },
    ).catch((error: unknown) => {
      console.error("messenger businesses", error instanceof Error ? error.message : error);
      return { data: [] };
    });
    for (const business of businesses.data ?? []) {
      add(business.owned_pages?.data);
      add(business.client_pages?.data);
    }
  }
  if (found.size === 0) {
    const granted = await graph<{ data?: { permission: string; status: string }[] }>("me/permissions", { params: { access_token: token } }).catch(
      () => ({ data: [] }),
    );
    console.error(
      "messenger nopages; permissions:",
      (granted.data ?? []).map((item) => `${item.permission}=${item.status}`).join(", ") || "none",
    );
  }
  return [...found.values()].map((page) => ({ id: String(page.id), name: String(page.name ?? ""), token: String(page.access_token) }));
}

// ── Stored pages ──

export type MessengerPage = {
  pageId: string;
  pageName: string;
  active: boolean;
  autoReply: boolean;
  autoReplyText: string | null;
  leadsCount: number;
  lastMessageAt: string | null;
  lastError: string | null;
};

function mapPage(row: Record<string, unknown>): MessengerPage {
  return {
    pageId: String(row.page_id),
    pageName: String(row.page_name ?? ""),
    active: Boolean(row.active),
    autoReply: Boolean(row.auto_reply),
    autoReplyText: row.auto_reply_text ? String(row.auto_reply_text) : null,
    leadsCount: Number(row.leads_count ?? 0),
    lastMessageAt: row.last_message_at ? new Date(String(row.last_message_at)).toISOString() : null,
    lastError: row.last_error ? String(row.last_error) : null,
  };
}

const PAGE_FIELDS = "page_id, page_name, active, auto_reply, auto_reply_text, leads_count, last_message_at, last_error";

export async function listPages(storeId: string): Promise<MessengerPage[]> {
  const rows = await getSql().query(
    `SELECT ${PAGE_FIELDS} FROM messenger_pages WHERE store_id = $1 ORDER BY active DESC, page_name`,
    [storeId],
  );
  return (rows as Record<string, unknown>[]).map(mapPage);
}

export async function savePages(storeId: string, pages: { id: string; name: string; token: string }[]): Promise<void> {
  const sql = getSql();
  for (const page of pages) {
    await sql.query(
      `INSERT INTO messenger_pages (store_id, page_id, page_name, access_token)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (store_id, page_id) DO UPDATE SET page_name = EXCLUDED.page_name, access_token = EXCLUDED.access_token,
         last_error = NULL, updated_at = now()`,
      [storeId, page.id, page.name.slice(0, 200), sealToken(page.token)],
    );
  }
}

async function pageToken(storeId: string, pageId: string): Promise<string | null> {
  const rows = await getSql().query(`SELECT access_token FROM messenger_pages WHERE store_id = $1 AND page_id = $2`, [storeId, pageId]);
  const row = rows[0] as { access_token?: string } | undefined;
  return row?.access_token ? openToken(row.access_token) : null;
}

export class PageTakenError extends Error {}

/** Turn a page on: Meta starts sending its messages to us. One page serves one shop at a time. */
export async function activatePage(storeId: string, pageId: string): Promise<void> {
  const token = await pageToken(storeId, pageId);
  if (!token) throw new Error("page not found");
  const sql = getSql();
  const taken = await sql.query(
    `SELECT 1 FROM messenger_pages WHERE page_id = $1 AND active AND store_id <> $2 LIMIT 1`,
    [pageId, storeId],
  );
  if (taken.length) throw new PageTakenError("page connected to another shop");
  await graph(`${pageId}/subscribed_apps`, { method: "POST", params: { subscribed_fields: "messages", access_token: token } });
  await sql.query(
    `UPDATE messenger_pages SET active = true, last_error = NULL, updated_at = now() WHERE store_id = $1 AND page_id = $2`,
    [storeId, pageId],
  );
}

export async function deactivatePage(storeId: string, pageId: string, remove: boolean): Promise<void> {
  const token = await pageToken(storeId, pageId).catch(() => null);
  if (token) {
    // Best effort: if Facebook refuses (token revoked), the page is still turned off on our side.
    await graph(`${pageId}/subscribed_apps`, { method: "DELETE", params: { access_token: token } }).catch(() => undefined);
  }
  const sql = getSql();
  if (remove) {
    await sql.query(`DELETE FROM messenger_pages WHERE store_id = $1 AND page_id = $2`, [storeId, pageId]);
  } else {
    await sql.query(`UPDATE messenger_pages SET active = false, updated_at = now() WHERE store_id = $1 AND page_id = $2`, [storeId, pageId]);
  }
}

export async function updatePageSettings(storeId: string, pageId: string, autoReply: boolean, text: string | null): Promise<void> {
  await getSql().query(
    `UPDATE messenger_pages SET auto_reply = $3, auto_reply_text = $4, updated_at = now() WHERE store_id = $1 AND page_id = $2`,
    [storeId, pageId, autoReply, text],
  );
}

// ── Webhook ──

export function validSignature(rawBody: string, header: string | null): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", appSecret()).update(rawBody, "utf8").digest("hex");
  const left = Buffer.from(header.slice(7));
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

type MessagingEvent = {
  sender?: { id?: string };
  recipient?: { id?: string };
  message?: { mid?: string; text?: string; is_echo?: boolean };
};

export type WebhookBody = { object?: string; entry?: { id?: string; messaging?: MessagingEvent[] }[] };

export async function handleWebhook(body: WebhookBody): Promise<number> {
  if (body.object !== "page" || !Array.isArray(body.entry)) return 0;
  let handled = 0;
  for (const entry of body.entry) {
    for (const event of entry.messaging ?? []) {
      const pageId = String(event.recipient?.id ?? entry.id ?? "");
      const psid = String(event.sender?.id ?? "");
      const text = event.message?.text;
      if (!pageId || !psid || !text || event.message?.is_echo) continue;
      try {
        if (await handleMessage(pageId, psid, event.message?.mid ?? null, text)) handled += 1;
      } catch (error) {
        await getSql()
          .query(`UPDATE messenger_pages SET last_error = $2 WHERE page_id = $1 AND active`, [pageId, String(error instanceof Error ? error.message : error).slice(0, 300)])
          .catch(() => undefined);
      }
    }
  }
  if (Math.random() < 0.05) await pruneMessenger();
  return handled;
}

/** Chat text older than 48 hours is cleared (the privacy policy promises it). Safe to run often. */
export async function pruneMessenger(): Promise<void> {
  const sql = getSql();
  await sql
    .query(`DELETE FROM messenger_threads WHERE updated_at < now() - make_interval(hours => $1)`, [THREAD_RESET_HOURS])
    .catch(() => undefined);
  await sql.query(`DELETE FROM messenger_events WHERE created_at < now() - interval '3 days'`).catch(() => undefined);
}

async function handleMessage(pageId: string, psid: string, mid: string | null, text: string): Promise<boolean> {
  const sql = getSql();
  if (!(await firstDelivery(mid))) return false;
  const pages = await sql.query(
    `SELECT store_id, access_token, auto_reply, auto_reply_text FROM messenger_pages WHERE page_id = $1 AND active LIMIT 1`,
    [pageId],
  );
  const page = pages[0] as { store_id: string; access_token: string; auto_reply: boolean; auto_reply_text: string | null } | undefined;
  if (!page) return false;
  const store = await findStoreById(String(page.store_id));
  if (!store || !storeIsServed(store)) return false;
  await sql.query(`UPDATE messenger_pages SET last_message_at = now() WHERE page_id = $1 AND active`, [pageId]);

  const token = openToken(page.access_token);
  const result = await collectChatLead({
    store,
    channelId: pageId,
    userId: psid,
    text,
    source: "messenger",
    lookupName: () =>
      graph<{ first_name?: string; last_name?: string }>(psid, { params: { fields: "first_name,last_name", access_token: token } })
        .then((profile) => [profile.first_name, profile.last_name].filter(Boolean).join(" ").trim() || null)
        .catch(() => null),
  });
  if (!result.lead) return result.updated;
  await sql.query(`UPDATE messenger_pages SET leads_count = leads_count + 1 WHERE page_id = $1 AND active`, [pageId]);

  if (page.auto_reply && result.reply) {
    await graph("me/messages", {
      method: "POST",
      params: { access_token: token },
      body: {
        recipient: { id: psid },
        messaging_type: "RESPONSE",
        message: { text: (page.auto_reply_text || DEFAULT_AUTO_REPLY).slice(0, 640) },
      },
    })
      .then(() => markReplied(pageId, psid))
      .catch(() => undefined);
  }
  return true;
}

// ── Shared by Messenger and WhatsApp: a chat becomes a lead once a phone number shows up. ──

/** Meta retries deliveries; each message id is handled once. */
export async function firstDelivery(mid: string | null): Promise<boolean> {
  if (!mid) return true;
  const fresh = await getSql().query(`INSERT INTO messenger_events (mid) VALUES ($1) ON CONFLICT DO NOTHING RETURNING mid`, [mid.slice(0, 200)]);
  return fresh.length > 0;
}

export async function markReplied(channelId: string, userId: string): Promise<void> {
  await getSql().query(`UPDATE messenger_threads SET replied_at = now() WHERE page_id = $1 AND psid = $2`, [channelId, userId]);
}

type ChatStore = NonNullable<Awaited<ReturnType<typeof findStoreById>>>;

/**
 * Adds the message to the chat (kept 48 hours), and saves a lead when a phone number is in it.
 * `lead` is set when a new lead was saved; `updated` when details were added to the chat's lead;
 * `reply` when the buyer should get the one-time auto-reply (not yet replied, not blocked).
 */
export async function collectChatLead(input: {
  store: ChatStore;
  channelId: string;
  userId: string;
  text: string;
  source: "messenger" | "whatsapp";
  profileName?: string | null;
  lookupName?: () => Promise<string | null>;
  /** WhatsApp: the sender's own number, used when the chat has an address or product but no number. */
  fallbackPhone?: string | null;
}): Promise<{ lead: { id: string } | null; updated: boolean; reply: boolean }> {
  const { store, channelId: pageId, userId: psid, text } = input;
  const sql = getSql();
  const none = { lead: null, updated: false, reply: false };
  const threads = await sql.query(
    `INSERT INTO messenger_threads (page_id, psid, store_id, buffer)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (page_id, psid) DO UPDATE SET
       buffer = CASE WHEN messenger_threads.updated_at < now() - make_interval(hours => $5)
                     THEN EXCLUDED.buffer
                     ELSE right(messenger_threads.buffer || E'\\n' || EXCLUDED.buffer, $6) END,
       lead_id = CASE WHEN messenger_threads.updated_at < now() - make_interval(hours => $5) THEN NULL ELSE messenger_threads.lead_id END,
       replied_at = CASE WHEN messenger_threads.updated_at < now() - make_interval(hours => $5) THEN NULL ELSE messenger_threads.replied_at END,
       store_id = EXCLUDED.store_id,
       updated_at = now()
     RETURNING buffer, customer_name, lead_id, replied_at`,
    [pageId, psid, store.id, text.slice(0, BUFFER_LIMIT), THREAD_RESET_HOURS, BUFFER_LIMIT],
  );
  const thread = threads[0] as { buffer: string; customer_name: string | null; lead_id: string | null; replied_at: string | null };
  let parsed = parseCustomerMessage(thread.buffer);
  // A new number in the same chat is a new order: read that message alone, not the older chat.
  const latest = parseCustomerMessage(text);
  const newNumber = Boolean(latest.phone && parsed.phone && latest.phone !== parsed.phone);
  if (newNumber) {
    parsed = latest;
    // Start the chat over from this message, so later details attach to the new order.
    await sql.query(`UPDATE messenger_threads SET buffer = $3 WHERE page_id = $1 AND psid = $2`, [pageId, psid, text.slice(0, BUFFER_LIMIT)]);
  }
  if (!parsed.phone && input.fallbackPhone && (parsed.address || parsed.district)) parsed = { ...parsed, phone: input.fallbackPhone };
  if (!parsed.phone) return none;

  if (thread.lead_id) {
    const current = await sql.query(`SELECT phone_normalized FROM leads WHERE id = $1 AND store_id = $2`, [thread.lead_id, store.id]);
    const currentPhone = (current[0] as { phone_normalized?: string } | undefined)?.phone_normalized;
    if (currentPhone === parsed.phone) {
      // Same customer sent more details (address, product) after the number: fill the gaps only.
      await sql.query(
        `UPDATE leads SET
           customer_name = COALESCE(customer_name, $3),
           address = COALESCE(address, $4),
           district = COALESCE(district, $5),
           is_dhaka = CASE WHEN district IS NULL AND $5::text IS NOT NULL THEN $6 ELSE is_dhaka END,
           product_summary = COALESCE(product_summary, $7),
           cart_value = CASE WHEN cart_value = 0 AND $8::int > 0 THEN $8::int ELSE cart_value END,
           updated_at = now()
         WHERE id = $1 AND store_id = $2`,
        [thread.lead_id, store.id, parsed.name, parsed.address, parsed.district, parsed.isDhaka, parsed.product, parsed.price ?? 0],
      );
      return { ...none, updated: true };
    }
  }

  let customerName = parsed.name ?? (newNumber ? null : thread.customer_name) ?? input.profileName ?? null;
  if (!customerName && input.lookupName) customerName = await input.lookupName();
  const saved = await upsertLead(store, {
    source: input.source,
    customerName: customerName ? customerName.slice(0, 120) : null,
    phoneRaw: parsed.phone,
    phoneNormalized: parsed.phone,
    address: parsed.address,
    district: parsed.district,
    isDhaka: parsed.isDhaka,
    productSummary: parsed.product,
    cartValue: parsed.price ?? 0,
    status: "ordered",
    advanceTrxId: null,
    externalOrderId: null,
    smsStatus: "skipped",
  });
  await sql.query(
    `UPDATE messenger_threads SET lead_id = $3, customer_name = COALESCE(customer_name, $4) WHERE page_id = $1 AND psid = $2`,
    [pageId, psid, saved.lead.id, customerName],
  );
  const blocked = saved.risk.codDecision === "blocked" || saved.risk.blacklisted;
  return { lead: { id: saved.lead.id }, updated: false, reply: !thread.replied_at && !blocked };
}
