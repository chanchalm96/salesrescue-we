import "server-only";

import { asNumber, getSql } from "@/lib/db";
import type { StoreRecord } from "@/lib/stores";

export type WeekStats = {
  incomplete: number;
  recovered: number;
  recoveredValue: number;
  highRiskOrBlocked: number;
  ordered: number;
};

export async function weeklyStats(storeId: string): Promise<WeekStats> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT
       COUNT(*) FILTER (WHERE status = 'incomplete')::int AS incomplete,
       COUNT(*) FILTER (WHERE status = 'recovered')::int AS recovered,
       COALESCE(SUM(cart_value) FILTER (WHERE status = 'recovered'), 0)::int AS recovered_value,
       COUNT(*) FILTER (WHERE risk_level IN ('high', 'blocked'))::int AS high_risk,
       COUNT(*) FILTER (WHERE status = 'ordered')::int AS ordered
     FROM leads
     WHERE store_id = $1 AND created_at >= now() - interval '7 days'`,
    [storeId],
  );
  const row = (Array.isArray(rows) ? rows[0] : {}) as Record<string, unknown>;
  return {
    incomplete: asNumber(row.incomplete, 0),
    recovered: asNumber(row.recovered, 0),
    recoveredValue: asNumber(row.recovered_value, 0),
    highRiskOrBlocked: asNumber(row.high_risk, 0),
    ordered: asNumber(row.ordered, 0),
  };
}

export function buildWeeklyReport(storeName: string, stats: WeekStats, avgReturnCost: number): string {
  const saved = stats.highRiskOrBlocked * Math.max(0, avgReturnCost);
  const empty = stats.incomplete + stats.recovered + stats.ordered + stats.highRiskOrBlocked === 0;
  const lines = [
    `SalesRescue সাপ্তাহিক রিপোর্ট — ${storeName}`,
    "সময়: গত ৭ দিনের আসল ডেটা",
    `অসম্পূর্ণ লিড: ${stats.incomplete}`,
    `উদ্ধার: ${stats.recovered}টি, মূল্য ৳${stats.recoveredValue}`,
    `অর্ডার: ${stats.ordered}`,
    `উচ্চ ঝুঁকি / ব্লক: ${stats.highRiskOrBlocked}`,
    `আনুমানিক রিটার্ন খরচ সাশ্রয়: ৳${saved}`,
    `(হিসাব: উচ্চ ঝুঁকি/ব্লক সংখ্যা × স্টোরের গড় রিটার্ন খরচ ৳${avgReturnCost})`,
  ];
  if (empty) lines.push("এই সপ্তাহে এখনো কোনো লিড বা অর্ডার নেই।");
  return lines.join("\n").slice(0, 3900);
}

export async function sendTelegramMessage(
  token: string,
  chatId: string,
  text: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const trimmedToken = token.trim();
  const trimmedChat = chatId.trim();
  if (!trimmedToken || !trimmedChat) {
    return { ok: false, error: "টেলিগ্রাম বট টোকেন বা চ্যাট আইডি সেট করা নেই।" };
  }
  if (!/^\d+:[A-Za-z0-9_-]+$/.test(trimmedToken)) {
    return { ok: false, error: "টেলিগ্রাম বট টোকেনটি সঠিক ফরম্যাটে নেই।" };
  }
  const response = await fetch(`https://api.telegram.org/bot${trimmedToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: trimmedChat,
      text,
      disable_web_page_preview: true,
    }),
    signal: AbortSignal.timeout(12000),
  });
  let payload: { ok?: boolean; description?: string } = {};
  try {
    payload = (await response.json()) as { ok?: boolean; description?: string };
  } catch {
    payload = {};
  }
  if (response.ok && payload.ok !== false) return { ok: true };
  const description = payload.description ?? "";
  if (response.status === 401 || /unauthorized/i.test(description)) {
    return { ok: false, error: "টেলিগ্রাম টোকেন গ্রহণ করেনি।" };
  }
  if (/chat not found/i.test(description)) {
    return { ok: false, error: "চ্যাট আইডি পাওয়া যায়নি। বটকে চ্যাটে যোগ করে /start দিন।" };
  }
  return { ok: false, error: description || "টেলিগ্রাম রিপোর্ট পাঠানো যায়নি।" };
}

export async function sendStoreWeeklyReport(store: StoreRecord) {
  if (!store.telegramBotToken || !store.telegramChatId) {
    return { ok: false as const, store: store.name, error: "টেলিগ্রাম বট টোকেন বা চ্যাট আইডি সেট করা নেই।" };
  }
  const stats = await weeklyStats(store.id);
  const text = buildWeeklyReport(store.name, stats, store.avgReturnCost);
  const sent = await sendTelegramMessage(store.telegramBotToken, store.telegramChatId, text);
  if (!sent.ok) return { ok: false as const, store: store.name, error: sent.error };
  return { ok: true as const, store: store.name, stats };
}
