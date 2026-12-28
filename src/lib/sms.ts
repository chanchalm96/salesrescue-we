import "server-only";

import { leadWithinLimitSql, planFeatureSql, planJoinSql, servedStoreSql } from "@/lib/billing";
import { asNumber, asText, getSql } from "@/lib/db";
import { DEFAULT_FOLLOWUP_TEMPLATE, DEFAULT_SMS_TEMPLATE } from "@/lib/sms-template";

export { DEFAULT_FOLLOWUP_TEMPLATE, DEFAULT_SMS_TEMPLATE };

export function renderSmsTemplate(
  template: string | null,
  vars: { name: string; store: string; amount: string },
  fallback: string = DEFAULT_SMS_TEMPLATE,
): string {
  const source = template?.trim() || fallback;
  return source
    .replaceAll("{name}", vars.name || "গ্রাহক")
    .replaceAll("{store}", vars.store || "স্টোর")
    .replaceAll("{amount}", vars.amount || "0");
}

type PendingSms = {
  step: 1 | 2;
  leadId: string;
  phone: string;
  customerName: string | null;
  cartValue: number;
  storeName: string;
  provider: string;
  apiKey: string | null;
  senderId: string | null;
  template: string | null;
};

async function loadPending(storeId?: string): Promise<PendingSms[]> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT
       l.id, l.phone_normalized, l.customer_name, l.cart_value,
       s.name AS store_name, s.sms_provider, s.sms_api_key, s.sms_sender_id, s.sms_template_bn
     FROM leads l
     JOIN stores s ON s.id = l.store_id
     ${planJoinSql("s")}
     WHERE l.status = 'incomplete'
       AND ${servedStoreSql("s")}
       AND ${leadWithinLimitSql("l", "s")}
       AND l.sms_status = 'pending'
       AND l.source IS DISTINCT FROM 'test'
       AND l.call_status IS DISTINCT FROM 'fake'
       AND l.created_at <= now() - (GREATEST(s.sms_delay_minutes, 0) * interval '1 minute')
       AND ($1::uuid IS NULL OR l.store_id = $1::uuid)
     ORDER BY l.created_at ASC
     LIMIT 100`,
    [storeId ?? null],
  );
  return mapPending(rows, 1);
}

function mapPending(rows: unknown, step: 1 | 2): PendingSms[] {
  return (Array.isArray(rows) ? rows : []).map((row) => {
    const record = row as Record<string, unknown>;
    return {
      step,
      leadId: String(record.id),
      phone: String(record.phone_normalized ?? ""),
      customerName: asText(record.customer_name),
      cartValue: asNumber(record.cart_value, 0),
      storeName: String(record.store_name ?? ""),
      provider: String(record.sms_provider ?? "none"),
      apiKey: asText(record.sms_api_key),
      senderId: asText(record.sms_sender_id),
      template: asText(step === 2 ? record.followup_template_bn : record.sms_template_bn),
    };
  });
}

/**
 * Step 2: one offer reminder, only for carts at or above the store's minimum, a set number of
 * hours after the first SMS went out, and only while the lead is still incomplete.
 */
async function loadFollowups(storeId?: string): Promise<PendingSms[]> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT
       l.id, l.phone_normalized, l.customer_name, l.cart_value,
       s.name AS store_name, s.sms_provider, s.sms_api_key, s.sms_sender_id, s.followup_template_bn
     FROM leads l
     JOIN stores s ON s.id = l.store_id
     ${planJoinSql("s")}
     WHERE s.followup_enabled = true
       AND ${servedStoreSql("s")}
       AND ${planFeatureSql("followup")}
       AND ${leadWithinLimitSql("l", "s")}
       AND l.status = 'incomplete'
       AND l.sms_status = 'sent'
       AND l.followup_status = 'pending'
       AND l.source IS DISTINCT FROM 'test'
       AND l.call_status IS DISTINCT FROM 'fake'
       AND l.cart_value > 0
       AND l.cart_value >= s.followup_min_cart
       AND l.sms_sent_at <= now() - (GREATEST(s.followup_delay_hours, 1) * interval '1 hour')
       AND l.sms_sent_at > now() - interval '3 days'
       AND ($1::uuid IS NULL OR l.store_id = $1::uuid)
     ORDER BY l.sms_sent_at ASC
     LIMIT 100`,
    [storeId ?? null],
  );
  return mapPending(rows, 2);
}

async function markSms(leadId: string, status: "sent" | "failed", step: 1 | 2 = 1) {
  const sql = getSql();
  if (step === 2) {
    await sql.query(
      `UPDATE leads
       SET followup_status = $2,
           followup_sent_at = CASE WHEN $2 = 'sent' THEN now() ELSE followup_sent_at END,
           updated_at = now()
       WHERE id = $1`,
      [leadId, status],
    );
    return;
  }
  await sql.query(
    `UPDATE leads
     SET sms_status = $2,
         sms_sent_at = CASE WHEN $2 = 'sent' THEN now() ELSE sms_sent_at END,
         updated_at = now()
     WHERE id = $1`,
    [leadId, status],
  );
}

function toLocalPhone(phone: string): string {
  return phone.startsWith("880") ? `0${phone.slice(3)}` : phone;
}

function toIntlPhone(phone: string): string {
  if (phone.startsWith("01") && phone.length === 11) return `880${phone.slice(1)}`;
  return phone;
}

export async function sendGreenweb(apiKey: string, phone: string, message: string): Promise<string> {
  const url = new URL("http://api.greenweb.com.bd/api.php");
  url.searchParams.set("token", apiKey);
  url.searchParams.set("to", toLocalPhone(phone));
  url.searchParams.set("message", message);
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  const body = (await response.text()).trim();
  if (!response.ok || /error|invalid|fail/i.test(body)) {
    throw new Error(body || "Greenweb SMS ব্যর্থ হয়েছে।");
  }
  return body || "sent";
}

export async function sendBulkSmsBd(apiKey: string, senderId: string, phone: string, message: string): Promise<string> {
  const url = new URL("http://bulksmsbd.net/api/smsapi");
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("type", "unicode");
  url.searchParams.set("number", toIntlPhone(phone));
  url.searchParams.set("senderid", senderId);
  url.searchParams.set("message", message);
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  const body = (await response.text()).trim();
  if (!response.ok) throw new Error(body || "BulkSMSBD SMS ব্যর্থ হয়েছে।");
  try {
    const parsed = JSON.parse(body) as { response_code?: number; error_message?: string; success_message?: string };
    if (typeof parsed.response_code === "number" && parsed.response_code >= 400) {
      throw new Error(parsed.error_message || "BulkSMSBD SMS ব্যর্থ হয়েছে।");
    }
  } catch (error) {
    if (error instanceof SyntaxError) return body || "sent";
    throw error;
  }
  return body || "sent";
}

async function sendCustomHttp(endpoint: string, senderId: string | null, phone: string, message: string): Promise<string> {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    throw new Error("কাস্টম SMS ঠিকানা একটি পূর্ণ URL হতে হবে।");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("কাস্টম SMS ঠিকানা একটি পূর্ণ URL হতে হবে।");
  }
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/plain" },
    body: JSON.stringify({ to: phone, message, sender_id: senderId }),
    signal: AbortSignal.timeout(12000),
  });
  const body = (await response.text()).trim();
  if (!response.ok) throw new Error(body.slice(0, 180) || "কাস্টম SMS ব্যর্থ হয়েছে।");
  return body || "sent";
}

async function dispatch(row: PendingSms, message: string): Promise<void> {
  if (row.provider === "none") {
    throw new Error("SKIP_UNCONFIGURED");
  }
  if (!row.apiKey) throw new Error("SMS API কী সেট করা নেই।");
  if (row.provider === "greenweb") {
    await sendGreenweb(row.apiKey, row.phone, message);
    return;
  }
  if (row.provider === "bulksmsbd") {
    if (!row.senderId) throw new Error("BulkSMSBD সেন্ডার আইডি সেট করা নেই।");
    await sendBulkSmsBd(row.apiKey, row.senderId, row.phone, message);
    return;
  }
  if (row.provider === "custom_http") {
    await sendCustomHttp(row.apiKey, row.senderId, row.phone, message);
    return;
  }
  throw new Error("অজানা SMS প্রোভাইডার।");
}

export async function processRecoverySms(storeId?: string) {
  const [first, second] = await Promise.all([loadPending(storeId), loadFollowups(storeId)]);
  const pending = [...first, ...second];
  const results: { leadId: string; step: 1 | 2; status: "sent" | "failed" | "skipped"; error?: string }[] = [];
  for (const row of pending) {
    if (!/^01[3-9]\d{8}$/.test(row.phone)) {
      await markSms(row.leadId, "failed", row.step);
      results.push({ leadId: row.leadId, step: row.step, status: "failed", error: "ফোন নম্বর সঠিক নয়।" });
      continue;
    }
    if (row.provider === "none" || !row.apiKey) {
      results.push({ leadId: row.leadId, step: row.step, status: "skipped", error: "SMS গেটওয়ে এখনো সেট করা নেই।" });
      continue;
    }
    const message = renderSmsTemplate(
      row.template,
      {
        name: row.customerName ?? "গ্রাহক",
        store: row.storeName,
        amount: String(row.cartValue),
      },
      row.step === 2 ? DEFAULT_FOLLOWUP_TEMPLATE : DEFAULT_SMS_TEMPLATE,
    );
    try {
      await dispatch(row, message);
      await markSms(row.leadId, "sent", row.step);
      results.push({ leadId: row.leadId, step: row.step, status: "sent" });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "SMS ব্যর্থ হয়েছে।";
      if (reason === "SKIP_UNCONFIGURED") {
        results.push({ leadId: row.leadId, step: row.step, status: "skipped", error: "SMS গেটওয়ে এখনো সেট করা নেই।" });
        continue;
      }
      await markSms(row.leadId, "failed", row.step);
      results.push({ leadId: row.leadId, step: row.step, status: "failed", error: reason.slice(0, 180) });
    }
  }
  return {
    processed: results.length,
    sent: results.filter((item) => item.status === "sent").length,
    followupsSent: results.filter((item) => item.step === 2 && item.status === "sent").length,
    failed: results.filter((item) => item.status === "failed").length,
    skipped: results.filter((item) => item.status === "skipped").length,
    results,
  };
}

/** Sends one SMS through the shop's own SMS company. Throws "SKIP_UNCONFIGURED" when none is set. */
export async function sendStoreSms(
  sender: { smsProvider: string; smsApiKey: string | null; smsSenderId: string | null; name: string },
  phone: string,
  message: string,
): Promise<void> {
  await dispatch(
    {
      step: 1,
      leadId: "",
      phone,
      customerName: null,
      cartValue: 0,
      storeName: sender.name,
      provider: sender.smsProvider,
      apiKey: sender.smsApiKey,
      senderId: sender.smsSenderId,
      template: null,
    },
    message,
  );
}
