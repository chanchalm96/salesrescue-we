import "server-only";

import { RED_ACTIONS, type RedAction } from "@/lib/cod-decision";
import { servedStoreSql, storeAccess, storeFeatureSql } from "@/lib/billing";
import { generateApiKey } from "@/lib/api-key";
import { courierAccessMode } from "@/lib/courier";
import { normalizeWaTemplates } from "@/lib/wa-templates";
import { asBoolean, asNumber, asObject, asText, getSql, isUniqueViolation } from "@/lib/db";

export const PLATFORMS = ["woocommerce", "shopify", "custom", "facebook"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const SMS_PROVIDERS = ["none", "greenweb", "bulksmsbd", "custom_http"] as const;
export type SmsProvider = (typeof SMS_PROVIDERS)[number];

export const COURIER_PROVIDERS = ["manual", "bdcourier"] as const;
export type CourierProvider = (typeof COURIER_PROVIDERS)[number];

export type StoreRecord = {
  id: string;
  name: string;
  slug: string;
  ownerName: string;
  email: string;
  passwordHash: string;
  phone: string | null;
  platform: string;
  apiKey: string;
  /** Set only when the super admin opened this shop's dashboard ("Login as shop"). */
  impersonatedBy: string | null;
  /** Set when a team member (moderator) is logged in, not the owner. */
  memberId: string | null;
  memberName: string | null;
  /** New orders are shared out among active team members. */
  teamAutoAssign: boolean;
  partialCodEnabled: boolean;
  riskThreshold: number;
  dhakaAdvance: number;
  outsideDhakaAdvance: number;
  redThreshold: number;
  redAction: RedAction;
  /** Ask risky buyers on the order page to confirm their number with an SMS code. */
  otpRisky: boolean;
  /** Order pages check the buyer's IP; a VPN or proxy order must confirm with an SMS code. */
  vpnCheck: boolean;
  duplicateWindowMinutes: number;
  /** New orders get one SMS with a confirm/cancel link (buyer-reply.ts). */
  confirmSms: boolean;
  bkashNumber: string | null;
  nagadNumber: string | null;
  /** How buyers send the advance: "send_money" to a personal number or "payment" to a merchant number. */
  payMode: PayMode;
  smsProvider: string;
  smsApiKey: string | null;
  smsSenderId: string | null;
  smsDelayMinutes: number;
  smsTemplateBn: string | null;
  courierApiProvider: string;
  courierApiKey: string | null;
  telegramBotToken: string | null;
  telegramChatId: string | null;
  avgReturnCost: number;
  followupEnabled: boolean;
  followupMinCart: number;
  followupDelayHours: number;
  followupTemplateBn: string | null;
  checkoutUrl: string | null;
  checkoutAlertOpen: boolean;
  checkoutCheckedAt: string | null;
  checkoutLastError: string | null;
  planId: string | null;
  planName: string | null;
  onTrial: boolean;
  paidUntil: string | null;
  suspended: boolean;
  websiteUrl: string | null;
  waTemplates: unknown;
  reviewLink: string | null;
  allowedDomains: string | null;
  /** Create the WooCommerce order as soon as a call marks the lead confirmed. */
  autoWcOrder: boolean;
  /** Create the WooCommerce order as soon as a lead typed in the panel is saved as an order. */
  wcOrderOnSave: boolean;
  alsoFacebook: boolean;
  /** Every platform the shop sells on, in display order. */
  platforms: Platform[];
  /** The WordPress site the plugin last reported (where orders are pushed). */
  pluginSiteUrl: string | null;
  pluginVersion: string | null;
  /** The connected Shopify shop (your-shop.myshopify.com), or null. */
  shopifyDomain: string | null;
  /** The courier whose account is connected for booking parcels ("steadfast"), or null. */
  courierBooking: string | null;
  /** When the shop's logo was last set, or null for none. */
  logoUpdatedAt: string | null;
  createdAt: string;
};

export type PayMode = "send_money" | "payment";

/** The menu name in the bKash/Nagad app the buyer uses for this shop. */
export function payModeLabel(mode: PayMode | null | undefined): string {
  return mode === "payment" ? "Payment" : "Send Money";
}

const STORE_COLUMNS = `
  id, name, slug, owner_name, email, password_hash, phone, platform, api_key,
  partial_cod_enabled, risk_threshold, dhaka_advance, outside_dhaka_advance, red_threshold, red_action, otp_risky, vpn_check, duplicate_window_minutes, confirm_sms,
  bkash_number, nagad_number, pay_mode, sms_provider, sms_api_key, sms_sender_id,
  sms_delay_minutes, sms_template_bn, courier_api_provider, courier_api_key,
  telegram_bot_token, telegram_chat_id, avg_return_cost,
  followup_enabled, followup_min_cart, followup_delay_hours, followup_template_bn,
  checkout_url, checkout_alert_open, checkout_checked_at, checkout_last_error,
  plan_id, paid_until, suspended, website_url, created_at,
  wa_templates, review_link, allowed_domains, auto_wc_order, wc_order_on_save, also_facebook, platforms, plugin_site_url, plugin_version, courier_booking_provider, shopify_domain,
  (SELECT p.is_trial FROM plans p WHERE p.id = plan_id) AS plan_is_trial,
  (SELECT p.name FROM plans p WHERE p.id = plan_id) AS plan_name
`;

/** Parse and order a platform list; unknown names are dropped. */
export function cleanPlatforms(list: unknown[]): Platform[] {
  const wanted = new Set(list.map((v) => String(v).trim()));
  return PLATFORMS.filter((p) => wanted.has(p));
}

function platformsOf(row: Record<string, unknown>): Platform[] {
  const saved = typeof row.platforms === "string" && row.platforms.trim() ? cleanPlatforms(row.platforms.split(",")) : [];
  if (saved.length) return saved;
  const main = String(row.platform ?? "custom");
  const list: unknown[] = [main];
  if (main !== "facebook" && asBoolean(row.also_facebook, false)) list.push("facebook");
  const out = cleanPlatforms(list);
  return out.length ? out : ["custom"];
}

export function mapStore(row: Record<string, unknown>): StoreRecord {
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    slug: String(row.slug ?? ""),
    ownerName: String(row.owner_name ?? ""),
    email: String(row.email ?? ""),
    passwordHash: String(row.password_hash ?? ""),
    phone: asText(row.phone),
    platform: String(row.platform ?? "custom"),
    apiKey: String(row.api_key ?? ""),
    impersonatedBy: asText(row.impersonator_admin_id),
    memberId: asText(row.member_id),
    memberName: asText(row.member_name),
    teamAutoAssign: asBoolean(row.team_auto_assign, false),
    partialCodEnabled: asBoolean(row.partial_cod_enabled, true),
    riskThreshold: asNumber(row.risk_threshold, 60),
    dhakaAdvance: asNumber(row.dhaka_advance, 70),
    outsideDhakaAdvance: asNumber(row.outside_dhaka_advance, 130),
    redThreshold: asNumber(row.red_threshold, 30),
    redAction: (RED_ACTIONS as readonly string[]).includes(String(row.red_action)) ? (row.red_action as RedAction) : "advance",
    otpRisky: asBoolean(row.otp_risky, false),
    vpnCheck: asBoolean(row.vpn_check, false),
    duplicateWindowMinutes: asNumber(row.duplicate_window_minutes, 30),
    confirmSms: asBoolean(row.confirm_sms, false),
    bkashNumber: asText(row.bkash_number),
    nagadNumber: asText(row.nagad_number),
    payMode: row.pay_mode === "payment" ? "payment" : "send_money",
    smsProvider: String(row.sms_provider ?? "none"),
    smsApiKey: asText(row.sms_api_key),
    smsSenderId: asText(row.sms_sender_id),
    smsDelayMinutes: asNumber(row.sms_delay_minutes, 30),
    smsTemplateBn: asText(row.sms_template_bn),
    courierApiProvider: String(row.courier_api_provider ?? "manual"),
    courierApiKey: asText(row.courier_api_key),
    telegramBotToken: asText(row.telegram_bot_token),
    telegramChatId: asText(row.telegram_chat_id),
    avgReturnCost: asNumber(row.avg_return_cost, 130),
    followupEnabled: asBoolean(row.followup_enabled, false),
    followupMinCart: asNumber(row.followup_min_cart, 1500),
    followupDelayHours: asNumber(row.followup_delay_hours, 8),
    followupTemplateBn: asText(row.followup_template_bn),
    checkoutUrl: asText(row.checkout_url),
    checkoutAlertOpen: asBoolean(row.checkout_alert_open, false),
    checkoutCheckedAt: row.checkout_checked_at ? new Date(String(row.checkout_checked_at)).toISOString() : null,
    checkoutLastError: asText(row.checkout_last_error),
    planId: asText(row.plan_id),
    planName: asText(row.plan_name),
    onTrial: asBoolean(row.plan_is_trial, false),
    paidUntil: row.paid_until ? new Date(String(row.paid_until)).toISOString() : null,
    suspended: asBoolean(row.suspended, false),
    websiteUrl: asText(row.website_url),
    waTemplates: row.wa_templates ?? null,
    reviewLink: asText(row.review_link),
    allowedDomains: asText(row.allowed_domains),
    autoWcOrder: asBoolean(row.auto_wc_order, false),
    wcOrderOnSave: asBoolean(row.wc_order_on_save, false),
    alsoFacebook: asBoolean(row.also_facebook, false),
    platforms: platformsOf(row),
    pluginSiteUrl: asText(row.plugin_site_url),
    pluginVersion: asText(row.plugin_version),
    shopifyDomain: asText(row.shopify_domain),
    courierBooking: asText(row.courier_booking_provider),
    logoUpdatedAt: row.logo_updated_at ? new Date(String(row.logo_updated_at)).toISOString() : null,
    createdAt: String(row.created_at ?? ""),
  };
}

export function publicStore(store: StoreRecord) {
  return {
    name: store.name,
    slug: store.slug,
    partialCodEnabled: store.partialCodEnabled,
    riskThreshold: store.riskThreshold,
    dhakaAdvance: store.dhakaAdvance,
    outsideDhakaAdvance: store.outsideDhakaAdvance,
    bkashNumber: store.bkashNumber,
    nagadNumber: store.nagadNumber,
    payMode: store.payMode,
  };
}

export function storeCourierLive(store: Pick<StoreRecord, "courierApiProvider" | "courierApiKey">): boolean {
  return courierAccessMode(store.courierApiProvider, store.courierApiKey, process.env.BDCOURIER_API_KEY) !== "none";
}

export function sessionStore(store: StoreRecord) {
  return {
    id: store.id,
    name: store.name,
    slug: store.slug,
    email: store.email,
    ownerName: store.ownerName,
    phone: store.phone,
    platform: store.platform,
    // A moderator never gets the shop's keys.
    apiKey: store.memberId ? "" : store.apiKey,
    role: store.memberId ? ("member" as const) : ("owner" as const),
    memberName: store.memberName,
    impersonating: Boolean(store.impersonatedBy),
    courierLive: storeCourierLive(store),
    partialCodEnabled: store.partialCodEnabled,
    dhakaAdvance: store.dhakaAdvance,
    outsideDhakaAdvance: store.outsideDhakaAdvance,
    riskThreshold: store.riskThreshold,
    avgReturnCost: store.avgReturnCost,
    wooOrders: Boolean(store.pluginVersion),
    siteOrders: (store.pluginVersion ? "woo" : store.shopifyDomain ? "shopify" : null) as "woo" | "shopify" | null,
    autoWcOrder: store.autoWcOrder,
    wcOrderOnSave: store.wcOrderOnSave,
    alsoFacebook: store.alsoFacebook,
    platforms: store.platforms,
    courierBooking: store.courierBooking,
    logoUrl: store.logoUpdatedAt ? `/api/public/logo/${store.id}?v=${new Date(store.logoUpdatedAt).getTime()}` : null,
    access: { ...storeAccess(store), trial: store.onTrial, planName: store.planName },
  };
}

export function settingsStore(store: StoreRecord) {
  return {
    name: store.name,
    slug: store.slug,
    ownerName: store.ownerName,
    email: store.email,
    phone: store.phone,
    platform: store.platform,
    partialCodEnabled: store.partialCodEnabled,
    riskThreshold: store.riskThreshold,
    dhakaAdvance: store.dhakaAdvance,
    outsideDhakaAdvance: store.outsideDhakaAdvance,
    redThreshold: store.redThreshold,
    redAction: store.redAction,
    otpRisky: store.otpRisky,
    vpnCheck: store.vpnCheck,
    duplicateWindowMinutes: store.duplicateWindowMinutes,
    confirmSms: store.confirmSms,
    bkashNumber: store.bkashNumber ?? "",
    nagadNumber: store.nagadNumber ?? "",
    payMode: store.payMode,
    smsProvider: store.smsProvider,
    smsApiKey: store.smsApiKey ?? "",
    smsSenderId: store.smsSenderId ?? "",
    smsDelayMinutes: store.smsDelayMinutes,
    smsTemplateBn: store.smsTemplateBn ?? "",
    courierApiProvider: store.courierApiProvider,
    courierApiKey: store.courierApiKey ?? "",
    telegramBotToken: store.telegramBotToken ?? "",
    telegramChatId: store.telegramChatId ?? "",
    avgReturnCost: store.avgReturnCost,
    followupEnabled: store.followupEnabled,
    followupMinCart: store.followupMinCart,
    followupDelayHours: store.followupDelayHours,
    followupTemplateBn: store.followupTemplateBn ?? "",
    checkoutUrl: store.checkoutUrl ?? "",
    checkoutAlertOpen: store.checkoutAlertOpen,
    checkoutCheckedAt: store.checkoutCheckedAt,
    checkoutLastError: store.checkoutLastError ?? "",
    waTemplates: normalizeWaTemplates(store.waTemplates),
    waTemplatesCustom: Array.isArray(store.waTemplates),
    reviewLink: store.reviewLink ?? "",
    allowedDomains: store.allowedDomains ?? "",
  };
}

function rowFrom(rows: unknown): StoreRecord | null {
  const list = Array.isArray(rows) ? rows : [];
  const first = list[0];
  if (!first || typeof first !== "object") return null;
  return mapStore(first as Record<string, unknown>);
}

export async function findStoreByEmail(email: string): Promise<StoreRecord | null> {
  const sql = getSql();
  const rows = await sql.query(`SELECT ${STORE_COLUMNS} FROM stores WHERE email = $1 LIMIT 1`, [email]);
  return rowFrom(rows);
}

/** Shops whose mobile number matches (last 10 digits, so 017…, +88017… and 88017… all match). */
export async function findStoresByPhone(phone: string): Promise<StoreRecord[]> {
  const digits = phone.replace(/\D/g, "").slice(-10);
  if (digits.length !== 10) return [];
  const sql = getSql();
  const rows = await sql.query(
    `SELECT ${STORE_COLUMNS} FROM stores
     WHERE phone IS NOT NULL AND right(regexp_replace(phone, '\\D', '', 'g'), 10) = $1
     ORDER BY created_at DESC LIMIT 5`,
    [digits],
  );
  return (Array.isArray(rows) ? rows : []).map((row) => mapStore(row as Record<string, unknown>));
}

export async function findStoreByApiKey(apiKey: string): Promise<StoreRecord | null> {
  const sql = getSql();
  const rows = await sql.query(`SELECT ${STORE_COLUMNS} FROM stores WHERE api_key = $1 LIMIT 1`, [apiKey]);
  return rowFrom(rows);
}

export async function findStoreBySlug(slug: string): Promise<StoreRecord | null> {
  const sql = getSql();
  const rows = await sql.query(`SELECT ${STORE_COLUMNS} FROM stores WHERE slug = $1 LIMIT 1`, [slug]);
  return rowFrom(rows);
}

export async function listTelegramStores(): Promise<StoreRecord[]> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT ${STORE_COLUMNS} FROM stores s
     WHERE ${servedStoreSql("s")}
       AND ${storeFeatureSql("s", "telegram_reports")}
       AND COALESCE(telegram_bot_token, '') <> ''
       AND COALESCE(telegram_chat_id, '') <> ''
     ORDER BY created_at ASC`,
  );
  return (Array.isArray(rows) ? rows : []).map((row) => mapStore(row as Record<string, unknown>));
}

export async function findStoreById(id: string): Promise<StoreRecord | null> {
  const sql = getSql();
  const rows = await sql.query(`SELECT ${STORE_COLUMNS} FROM stores WHERE id = $1 LIMIT 1`, [id]);
  return rowFrom(rows);
}

const SETTINGS_COLUMNS = {
  name: "name",
  owner_name: "owner_name",
  phone: "phone",
  platform: "platform",
  platforms: "platforms",
  partial_cod_enabled: "partial_cod_enabled",
  risk_threshold: "risk_threshold",
  dhaka_advance: "dhaka_advance",
  outside_dhaka_advance: "outside_dhaka_advance",
  red_threshold: "red_threshold",
  red_action: "red_action",
  otp_risky: "otp_risky",
  vpn_check: "vpn_check",
  duplicate_window_minutes: "duplicate_window_minutes",
  confirm_sms: "confirm_sms",
  bkash_number: "bkash_number",
  nagad_number: "nagad_number",
  pay_mode: "pay_mode",
  sms_provider: "sms_provider",
  sms_api_key: "sms_api_key",
  sms_sender_id: "sms_sender_id",
  sms_delay_minutes: "sms_delay_minutes",
  sms_template_bn: "sms_template_bn",
  courier_api_provider: "courier_api_provider",
  courier_api_key: "courier_api_key",
  telegram_bot_token: "telegram_bot_token",
  telegram_chat_id: "telegram_chat_id",
  avg_return_cost: "avg_return_cost",
  followup_enabled: "followup_enabled",
  followup_min_cart: "followup_min_cart",
  followup_delay_hours: "followup_delay_hours",
  followup_template_bn: "followup_template_bn",
  checkout_url: "checkout_url",
  checkout_fail_count: "checkout_fail_count",
  checkout_alert_open: "checkout_alert_open",
  wa_templates: "wa_templates",
  review_link: "review_link",
  allowed_domains: "allowed_domains",
  auto_wc_order: "auto_wc_order",
  wc_order_on_save: "wc_order_on_save",
  also_facebook: "also_facebook",
} as const;

export type SettingsPatch = Partial<Record<keyof typeof SETTINGS_COLUMNS, string | number | boolean | null>>;

export async function rotateStoreApiKey(id: string): Promise<string | null> {
  const sql = getSql();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const apiKey = generateApiKey();
    try {
      const rows = await sql.query(`UPDATE stores SET api_key = $1 WHERE id = $2 RETURNING api_key`, [apiKey, id]);
      const row = Array.isArray(rows) ? rows[0] : null;
      if (!row || typeof row !== "object") return null;
      const next = String((row as { api_key?: unknown }).api_key ?? "");
      return next || null;
    } catch (error) {
      if (isUniqueViolation(error)) continue;
      throw error;
    }
  }
  return null;
}

export async function updateStoreSettings(id: string, patch: SettingsPatch): Promise<StoreRecord | null> {
  const sets: string[] = [];
  const values: unknown[] = [];
  for (const [column, value] of Object.entries(patch) as [keyof typeof SETTINGS_COLUMNS, unknown][]) {
    if (!(column in SETTINGS_COLUMNS)) continue;
    values.push(value);
    sets.push(`${column} = $${values.length}`);
  }
  if (sets.length === 0) return findStoreById(id);
  values.push(id);
  const sql = getSql();
  const rows = await sql.query(
    `UPDATE stores SET ${sets.join(", ")} WHERE id = $${values.length} RETURNING ${STORE_COLUMNS}`,
    values,
  );
  return rowFrom(rows);
}

export function readCourierSummary(value: unknown) {
  const summary = asObject(value);
  const breakdown = asObject(summary.providerBreakdown);
  return { summary, breakdown };
}
