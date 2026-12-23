import "server-only";

import { createSign } from "node:crypto";
import { ANDROID_APP } from "@/lib/app-release";
import { getSql } from "@/lib/db";

/**
 * Notifications to the SalesRescue Android app through Firebase Cloud Messaging (HTTP v1).
 * Needs FCM_SERVICE_ACCOUNT: the Firebase service-account JSON (raw or base64), set in hPanel.
 * Without it every call quietly does nothing.
 */
type ServiceAccount = { project_id: string; client_email: string; private_key: string };

function serviceAccount(): ServiceAccount | null {
  const raw = process.env.FCM_SERVICE_ACCOUNT?.trim();
  if (!raw) return null;
  try {
    const text = raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    const parsed = JSON.parse(text) as Partial<ServiceAccount>;
    if (!parsed.project_id || !parsed.client_email || !parsed.private_key) return null;
    return { project_id: parsed.project_id, client_email: parsed.client_email, private_key: parsed.private_key.replace(/\\n/g, "\n") };
  } catch {
    return null;
  }
}

export function fcmConfigured(): boolean {
  return serviceAccount() !== null;
}

const b64url = (input: string | Buffer) => Buffer.from(input).toString("base64url");

/** A signed JWT asking Google for an FCM access token. Exported for tests. */
export function fcmAssertion(account: ServiceAccount, nowSeconds: number): string {
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({
      iss: account.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: nowSeconds,
      exp: nowSeconds + 3600,
    }),
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  return `${header}.${claims}.${b64url(signer.sign(account.private_key))}`;
}

let cached: { token: string; expires: number } | null = null;

async function accessToken(account: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.expires - 120 > now) return cached.token;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: fcmAssertion(account, now) }),
    signal: AbortSignal.timeout(8000),
  });
  const data = (await response.json().catch(() => ({}))) as { access_token?: string; expires_in?: number };
  if (!response.ok || !data.access_token) throw new Error(`fcm token ${response.status}`);
  cached = { token: data.access_token, expires: now + (data.expires_in ?? 3600) };
  return data.access_token;
}

export async function saveAppToken(storeId: string, token: string, platform: string, version: string | null = null): Promise<void> {
  await getSql().query(
    `INSERT INTO app_push_tokens (store_id, token, platform, app_version) VALUES ($1, $2, $3, $4)
     ON CONFLICT (token) DO UPDATE SET store_id = EXCLUDED.store_id, platform = EXCLUDED.platform, app_version = EXCLUDED.app_version`,
    [storeId, token, platform, version],
  );
}

/** True when a is a newer version than b ("2.1.10" is newer than "2.1.9"). */
export function isNewerVersion(a: string, b: string): boolean {
  const x = a.split(".").map((n) => Number(n) || 0);
  const y = b.split(".").map((n) => Number(n) || 0);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  }
  return false;
}

/**
 * Apps from before 2.1.7 don't say their version, and 2.1.6 phones look the same as older ones,
 * so the first update notice goes out for 2.1.7.
 */
const FIRST_NOTICE_VERSION = "2.1.7";
let lastUpdateSweep = 0;

/**
 * Tells every Android phone on an older app, once per new version, that an update is on the site.
 * Tapping it opens the download (apps before 2.1.7 open the orders list instead). At most hourly.
 */
export async function sendUpdateNotices(): Promise<number> {
  const latest = ANDROID_APP.version;
  if (isNewerVersion(FIRST_NOTICE_VERSION, latest)) return 0;
  const account = serviceAccount();
  if (!account || Date.now() - lastUpdateSweep < 3_600_000) return 0;
  lastUpdateSweep = Date.now();
  const sql = getSql();
  const rows = (await sql.query(
    `SELECT id, token, app_version FROM app_push_tokens WHERE platform = 'android' AND update_notified IS DISTINCT FROM $1 LIMIT 500`,
    [latest],
  )) as { id: string; token: string; app_version: string | null }[];
  const due = rows.filter((row) => !row.app_version || isNewerVersion(latest, row.app_version));
  if (!due.length) return 0;
  const bearer = await accessToken(account);
  const url = `https://salesrescue.com${ANDROID_APP.file}`;
  let sent = 0;
  for (const row of due) {
    // Claim it first, so two servers never send the same notice twice.
    const claimed = (await sql.query(`UPDATE app_push_tokens SET update_notified = $2 WHERE id = $1 AND update_notified IS DISTINCT FROM $2 RETURNING id`, [
      row.id,
      latest,
    ])) as unknown[];
    if (!claimed.length) continue;
    const ok = await sendOne(account, bearer, row.id, row.token, {
      notification: { title: "অ্যাপের নতুন আপডেট এসেছে", body: `ভার্সন ${latest}। salesrescue.com/app থেকে নামিয়ে ইনস্টল করুন, পুরনোটা মুছতে হবে না।` },
      data: { kind: "update", url, tag: "salesrescue-update", leadId: "" },
      android: { priority: "normal", ttl: "604800s", notification: { channel_id: "orders", tag: "salesrescue-update" } },
    });
    if (ok) sent += 1;
  }
  return sent;
}

/** One message to one phone; drops the token when Firebase says it is gone. */
async function sendOne(account: ServiceAccount, bearer: string, id: string, token: string, message: Record<string, unknown>): Promise<boolean> {
  const sql = getSql();
  try {
    const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
      body: JSON.stringify({ message: { token, ...message } }),
      signal: AbortSignal.timeout(8000),
    });
    if (response.ok) {
      await sql.query(`UPDATE app_push_tokens SET last_sent_at = now() WHERE id = $1`, [id]);
      return true;
    }
    const text = await response.text().catch(() => "");
    if (response.status === 404 || /UNREGISTERED|INVALID_ARGUMENT.*token/i.test(text)) {
      await sql.query(`DELETE FROM app_push_tokens WHERE id = $1`, [id]);
    } else {
      console.warn("fcm failed", response.status);
    }
  } catch (error) {
    console.warn("fcm failed", (error as Error).message);
  }
  return false;
}

export async function removeAppToken(storeId: string, token: string): Promise<void> {
  await getSql().query(`DELETE FROM app_push_tokens WHERE store_id = $1 AND token = $2`, [storeId, token]);
}

export type AppPushMessage = { title: string; body: string; url: string; tag?: string };

/** Sends to every app install of a shop; drops tokens Firebase says are gone. Returns how many went. */
export async function fcmToStore(storeId: string, message: AppPushMessage): Promise<number> {
  const account = serviceAccount();
  if (!account) return 0;
  const sql = getSql();
  const rows = (await sql.query(`SELECT id, token FROM app_push_tokens WHERE store_id = $1 LIMIT 20`, [storeId])) as { id: string; token: string }[];
  if (!rows.length) return 0;
  const bearer = await accessToken(account);
  // lead-<id> (new order), courier-<id> (parcel status), ndr-<id> (delivery problem): open that order.
  const leadId = /^(lead|courier|ndr)-([0-9a-f-]{36})$/.exec(message.tag ?? "")?.[2] ?? "";
  let sent = 0;
  await Promise.all(
    rows.map(async (row) => {
      const ok = await sendOne(account, bearer, row.id, row.token, {
        notification: { title: message.title, body: message.body },
        data: { url: message.url, tag: message.tag ?? "", leadId },
        android: { priority: "high", ttl: "21600s", notification: { channel_id: "orders", tag: message.tag, sound: "default" } },
      });
      if (ok) sent += 1;
    }),
  );
  return sent;
}
