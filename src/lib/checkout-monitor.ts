import "server-only";

import { servedStoreSql, storeFeatureSql } from "@/lib/billing";
import { asBoolean, asNumber, asText, getSql } from "@/lib/db";
import { sendTelegramMessage } from "@/lib/telegram";

/** Two failed checks in a row (about 10 minutes) before alerting, so one slow response is not an alarm. */
const FAILS_BEFORE_ALERT = 2;

type MonitoredStore = {
  id: string;
  name: string;
  url: string;
  failCount: number;
  alertOpen: boolean;
  telegramBotToken: string | null;
  telegramChatId: string | null;
};

const PRIVATE_HOST = /^(localhost|.*\.local|.*\.internal|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?$|\[?f[cd][0-9a-f]{2}:)/i;

/** Only public web addresses are checked; the monitor never reaches into private networks. */
export function isMonitorableUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  if (url.username || url.password) return false;
  return !PRIVATE_HOST.test(url.hostname);
}

async function probe(url: string): Promise<{ up: boolean; reason: string }> {
  if (!isMonitorableUrl(url)) return { up: false, reason: "লিংকটি পাবলিক ওয়েবসাইটের নয়।" };
  try {
    const response = await fetch(url, {
      method: "GET",
      redirect: "manual",
      headers: { "User-Agent": "SalesRescueMonitor/1.0 (+https://salesrescue.com)", Accept: "text/html" },
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });
    await response.body?.cancel().catch(() => undefined);
    // Bot walls (403/429) cannot tell us the page is down, so they count as up.
    if (response.status >= 500) return { up: false, reason: `সার্ভার এরর (${response.status})` };
    if (response.status === 404 || response.status === 410) return { up: false, reason: `পেজ পাওয়া যাচ্ছে না (${response.status})` };
    return { up: true, reason: "" };
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return { up: false, reason: timedOut ? "১৫ সেকেন্ডেও পেজ খোলেনি" : "পেজে সংযোগ করা যায়নি" };
  }
}

async function loadStores(): Promise<MonitoredStore[]> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT id, name, checkout_url, checkout_fail_count, checkout_alert_open, telegram_bot_token, telegram_chat_id
     FROM stores s
     WHERE COALESCE(s.checkout_url, '') <> ''
       AND ${servedStoreSql("s")}
       AND ${storeFeatureSql("s", "checkout_monitor")}
     ORDER BY s.created_at ASC
     LIMIT 500`,
  );
  return (Array.isArray(rows) ? rows : []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: String(r.id),
      name: String(r.name ?? ""),
      url: String(r.checkout_url ?? ""),
      failCount: asNumber(r.checkout_fail_count, 0),
      alertOpen: asBoolean(r.checkout_alert_open, false),
      telegramBotToken: asText(r.telegram_bot_token),
      telegramChatId: asText(r.telegram_chat_id),
    };
  });
}

async function notify(store: MonitoredStore, text: string): Promise<boolean> {
  if (!store.telegramBotToken || !store.telegramChatId) return false;
  const sent = await sendTelegramMessage(store.telegramBotToken, store.telegramChatId, text).catch(() => ({ ok: false }));
  return sent.ok;
}

export async function runCheckoutMonitor() {
  const stores = await loadStores();
  const sql = getSql();
  const results: { storeId: string; up: boolean; alerted: boolean; recovered: boolean }[] = [];
  for (const store of stores) {
    const { up, reason } = await probe(store.url);
    let alertOpen = store.alertOpen;
    let alerted = false;
    let recovered = false;
    const failCount = up ? 0 : store.failCount + 1;
    if (!up && failCount >= FAILS_BEFORE_ALERT && !store.alertOpen) {
      alerted = await notify(
        store,
        [
          `🚨 ${store.name}: চেকআউট পেজ কাজ করছে না`,
          `কারণ: ${reason}`,
          `লিংক: ${store.url}`,
          "অ্যাড চালু থাকলে এখনই দেখুন, নইলে অ্যাডের টাকা নষ্ট হতে পারে। ঠিক হলে আবার জানাব।",
        ].join("\n"),
      );
      alertOpen = true;
    }
    if (up && store.alertOpen) {
      recovered = await notify(store, `✅ ${store.name}: চেকআউট পেজ আবার চালু হয়েছে।\nলিংক: ${store.url}`);
      alertOpen = false;
    }
    await sql.query(
      `UPDATE stores
       SET checkout_fail_count = $2,
           checkout_alert_open = $3,
           checkout_checked_at = now(),
           checkout_last_error = $4
       WHERE id = $1`,
      [store.id, failCount, alertOpen, up ? null : reason],
    );
    results.push({ storeId: store.id, up, alerted, recovered });
  }
  return {
    checked: results.length,
    down: results.filter((item) => !item.up).length,
    alerts: results.filter((item) => item.alerted).length,
    results,
  };
}
