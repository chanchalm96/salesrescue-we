import "server-only";

import { hasFeature, LOCKED_MESSAGE, storeIsServed, storePlanLimits, UPGRADE_MESSAGE } from "@/lib/billing";
import {
  CAMPAIGN_MAX_RECIPIENTS,
  CAMPAIGN_MESSAGE_MAX,
  CAMPAIGN_RULES,
  renderCampaignMessage,
  type CampaignChannel,
  type CampaignKind,
} from "@/lib/campaign-copy";
import { asNumber, asText, getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { sendStoreSms } from "@/lib/sms";
import type { StoreRecord } from "@/lib/stores";

const CAMPAIGNS_PER_DAY = 3;

export type CampaignRow = {
  id: string;
  kind: string;
  channel: string;
  message: string;
  audienceDays: number;
  recipients: number;
  sent: number;
  failed: number;
  createdAt: string;
};

export function clampDays(kind: CampaignKind, value: unknown): number {
  const rules = CAMPAIGN_RULES[kind];
  const days = Math.round(Number(value));
  if (!Number.isFinite(days)) return rules.defaultDays;
  return Math.min(rules.maxDays, Math.max(rules.minDays, days));
}

/**
 * Customers who ordered within the window (but not in the last few days), are not blacklisted
 * and have not had this kind of SMS within the cool-off period. One row per phone number.
 */
/**
 * Who a campaign goes to. Win-back also takes the shop's added past customers
 * (past_customers), whatever the day window, since they bought before SalesRescue.
 */
function audienceSql(limit: boolean, kind: CampaignKind): string {
  const imported =
    kind === "winback"
      ? `UNION ALL
        SELECT p.phone_normalized, p.customer_name, '-infinity'::timestamptz
        FROM past_customers p WHERE p.store_id = $1`
      : "";
  return `
    WITH pool AS (
      SELECT l.phone_normalized, l.customer_name, l.created_at
      FROM leads l
      WHERE l.store_id = $1
        AND l.status IN ('ordered', 'recovered')
        AND l.source IS DISTINCT FROM 'test'
        AND l.phone_normalized IS NOT NULL AND l.phone_normalized <> ''
        AND l.created_at >= now() - ($2::int * interval '1 day')
        AND l.created_at <= now() - ($3::int * interval '1 day')
      ${imported}
    ),
    latest AS (
      SELECT DISTINCT ON (phone_normalized) phone_normalized, customer_name
      FROM pool
      ORDER BY phone_normalized, (customer_name IS NULL), created_at DESC
    )
    SELECT a.phone_normalized, a.customer_name
    FROM latest a
    WHERE NOT EXISTS (
        SELECT 1 FROM blacklist b WHERE b.store_id = $1 AND b.phone_normalized = a.phone_normalized
      )
      AND NOT EXISTS (
        SELECT 1 FROM leads r
        WHERE r.store_id = $1 AND r.phone_normalized = a.phone_normalized
          AND r.status IN ('ordered', 'recovered')
          AND r.created_at > now() - ($3::int * interval '1 day')
      )
      AND NOT EXISTS (
        SELECT 1 FROM campaign_sends c
        WHERE c.store_id = $1 AND c.kind = $4 AND c.phone_normalized = a.phone_normalized
          AND c.status = 'sent' AND c.created_at > now() - ($5::int * interval '1 day')
      )
    ${limit ? `LIMIT ${CAMPAIGN_MAX_RECIPIENTS}` : ""}`;
}

function audienceParams(storeId: string, kind: CampaignKind, days: number) {
  const rules = CAMPAIGN_RULES[kind];
  return [storeId, days, rules.minAgeDays, kind, rules.coolOffDays];
}

export async function countAudience(storeId: string, kind: CampaignKind, days: number): Promise<number> {
  const sql = getSql();
  const rows = await sql.query(`SELECT count(*)::int AS n FROM (${audienceSql(false, kind)}) x`, audienceParams(storeId, kind, days));
  const first = Array.isArray(rows) ? (rows[0] as Record<string, unknown> | undefined) : undefined;
  return asNumber(first?.n, 0);
}

export async function listCampaigns(storeId: string): Promise<CampaignRow[]> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT id, kind, channel, message, audience_days, recipients, sent, failed, created_at
     FROM campaigns WHERE store_id = $1 ORDER BY created_at DESC LIMIT 20`,
    [storeId],
  );
  return (Array.isArray(rows) ? rows : []).map((raw) => {
    const row = raw as Record<string, unknown>;
    return {
      id: String(row.id),
      kind: String(row.kind),
      channel: String(row.channel ?? "sms"),
      message: String(row.message ?? ""),
      audienceDays: asNumber(row.audience_days, 0),
      recipients: asNumber(row.recipients, 0),
      sent: asNumber(row.sent, 0),
      failed: asNumber(row.failed, 0),
      createdAt: new Date(String(row.created_at)).toISOString(),
    };
  });
}

export async function campaignsAllowed(store: StoreRecord): Promise<boolean> {
  return hasFeature(await storePlanLimits(store), "campaigns");
}

export async function sendCampaign(
  store: StoreRecord,
  input: { kind: CampaignKind; days: number; message: string },
): Promise<CampaignRow> {
  if (!storeIsServed(store)) throw new HttpError(402, LOCKED_MESSAGE);
  if (!(await campaignsAllowed(store))) throw new HttpError(402, UPGRADE_MESSAGE);
  if (store.smsProvider === "none" || !store.smsApiKey) {
    throw new HttpError(400, "আগে সেটিংসে SMS কোম্পানি আর API কী সেট করুন।");
  }
  const template = input.message.trim().slice(0, CAMPAIGN_MESSAGE_MAX);
  if (template.length < 10) throw new HttpError(400, "মেসেজ লিখুন।");
  if (input.kind === "review") {
    if (!store.reviewLink) throw new HttpError(400, "আগে সেটিংসে রিভিউ লিংক দিন।");
    if (!template.includes("{link}")) throw new HttpError(400, "মেসেজে {link} রাখুন, সেখানে রিভিউ লিংক বসবে।");
  }

  const sql = getSql();
  const today = await sql.query(
    `SELECT count(*)::int AS n FROM campaigns WHERE store_id = $1 AND created_at > now() - interval '1 day'`,
    [store.id],
  );
  const todayCount = asNumber((Array.isArray(today) ? (today[0] as Record<string, unknown>) : undefined)?.n, 0);
  if (todayCount >= CAMPAIGNS_PER_DAY) {
    throw new HttpError(429, "২৪ ঘণ্টায় সর্বোচ্চ ৩টি ক্যাম্পেইন পাঠানো যায়। কাল আবার চেষ্টা করুন।");
  }

  const rows = await sql.query(audienceSql(true, input.kind), audienceParams(store.id, input.kind, input.days));
  const audience = (Array.isArray(rows) ? rows : []).map((raw) => {
    const row = raw as Record<string, unknown>;
    return { phone: String(row.phone_normalized), name: asText(row.customer_name) };
  });
  if (audience.length === 0) throw new HttpError(400, "এই সময়ের মধ্যে পাঠানোর মতো কোনো কাস্টমার নেই।");

  const created = await sql.query(
    `INSERT INTO campaigns (store_id, kind, message, audience_days, recipients)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [store.id, input.kind, template, input.days, audience.length],
  );
  const campaignId = String((created as Record<string, unknown>[])[0]?.id);

  let sent = 0;
  let failed = 0;
  let cursor = 0;
  async function worker() {
    while (cursor < audience.length) {
      const person = audience[cursor];
      cursor += 1;
      if (!person) continue;
      const text = renderCampaignMessage(template, { name: person.name, store: store.name, link: store.reviewLink });
      let status: "sent" | "failed" = "sent";
      try {
        await sendStoreSms(store, person.phone, text);
        sent += 1;
      } catch {
        status = "failed";
        failed += 1;
      }
      await sql.query(
        `INSERT INTO campaign_sends (campaign_id, store_id, kind, phone_normalized, status) VALUES ($1, $2, $3, $4, $5)`,
        [campaignId, store.id, input.kind, person.phone, status],
      );
    }
  }
  await Promise.all(Array.from({ length: Math.min(5, audience.length) }, () => worker()));

  await sql.query(`UPDATE campaigns SET sent = $2, failed = $3 WHERE id = $1`, [campaignId, sent, failed]);
  return {
    id: campaignId,
    kind: input.kind,
    channel: "sms",
    message: template,
    audienceDays: input.days,
    recipients: audience.length,
    sent,
    failed,
    createdAt: new Date().toISOString(),
  };
}

/** Shared checks for a campaign message, whatever the channel. */
function campaignTemplate(store: StoreRecord, kind: CampaignKind, message: string): string {
  const template = message.trim().slice(0, CAMPAIGN_MESSAGE_MAX);
  if (template.length < 10) throw new HttpError(400, "মেসেজ লিখুন।");
  if (kind === "review") {
    if (!store.reviewLink) throw new HttpError(400, "আগে সেটিংসে রিভিউ লিংক দিন।");
    if (!template.includes("{link}")) throw new HttpError(400, "মেসেজে {link} রাখুন, সেখানে রিভিউ লিংক বসবে।");
  }
  return template;
}

export type ManualRecipient = { phone: string; name: string | null; text: string };

/**
 * A WhatsApp or Messenger campaign: records the campaign and returns each customer with their
 * ready-made message. Nothing is sent here; the owner taps each one and markManualSend counts it.
 */
export async function startManualCampaign(
  store: StoreRecord,
  input: { kind: CampaignKind; days: number; message: string; channel: Exclude<CampaignChannel, "sms"> },
): Promise<{ campaign: CampaignRow; recipients: ManualRecipient[] }> {
  if (!storeIsServed(store)) throw new HttpError(402, LOCKED_MESSAGE);
  if (!(await campaignsAllowed(store))) throw new HttpError(402, UPGRADE_MESSAGE);
  const template = campaignTemplate(store, input.kind, input.message);
  const sql = getSql();
  const rows = await sql.query(audienceSql(true, input.kind), audienceParams(store.id, input.kind, input.days));
  const recipients = (Array.isArray(rows) ? rows : []).map((raw) => {
    const row = raw as Record<string, unknown>;
    const name = asText(row.customer_name);
    return {
      phone: String(row.phone_normalized),
      name,
      text: renderCampaignMessage(template, { name, store: store.name, link: store.reviewLink }),
    };
  });
  if (recipients.length === 0) throw new HttpError(400, "এই সময়ের মধ্যে পাঠানোর মতো কোনো কাস্টমার নেই।");
  const created = await sql.query(
    `INSERT INTO campaigns (store_id, kind, channel, message, audience_days, recipients)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, created_at`,
    [store.id, input.kind, input.channel, template, input.days, recipients.length],
  );
  const first = (created as Record<string, unknown>[])[0] ?? {};
  return {
    campaign: {
      id: String(first.id),
      kind: input.kind,
      channel: input.channel,
      message: template,
      audienceDays: input.days,
      recipients: recipients.length,
      sent: 0,
      failed: 0,
      createdAt: new Date(String(first.created_at ?? Date.now())).toISOString(),
    },
    recipients,
  };
}

/** Counts one tap on "send" in a WhatsApp/Messenger campaign. Tapping the same customer twice counts once. */
export async function markManualSend(store: StoreRecord, campaignId: string, phone: string): Promise<{ sent: number }> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT kind FROM campaigns WHERE id = $1 AND store_id = $2 AND channel <> 'sms' LIMIT 1`,
    [campaignId, store.id],
  );
  const campaign = Array.isArray(rows) ? (rows[0] as Record<string, unknown> | undefined) : undefined;
  if (!campaign) throw new HttpError(404, "ক্যাম্পেইন পাওয়া যায়নি।");
  await sql.query(
    `INSERT INTO campaign_sends (campaign_id, store_id, kind, phone_normalized, status)
     SELECT $1, $2, $3, $4, 'sent'
     WHERE NOT EXISTS (SELECT 1 FROM campaign_sends WHERE campaign_id = $1 AND phone_normalized = $4)`,
    [campaignId, store.id, String(campaign.kind), phone],
  );
  const updated = await sql.query(
    `UPDATE campaigns SET sent = (SELECT count(*) FROM campaign_sends WHERE campaign_id = $1) WHERE id = $1 RETURNING sent`,
    [campaignId],
  );
  return { sent: asNumber((updated as Record<string, unknown>[])[0]?.sent, 0) };
}
