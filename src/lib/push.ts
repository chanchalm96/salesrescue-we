import "server-only";

import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import webpush from "web-push";
import { getSql } from "@/lib/db";
import { fcmToStore } from "@/lib/fcm";
import type { LeadRecord } from "@/lib/leads";

// VAPID keys are made once and kept in the database, sealed with SESSION_SECRET,
// so nobody has to create or paste keys on the server.

function key(): Buffer {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set");
  return Buffer.from(hkdfSync("sha256", secret, "salesrescue", "push-vapid-v1", 32));
}

function seal(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `v1:${iv.toString("base64")}:${cipher.getAuthTag().toString("base64")}:${body.toString("base64")}`;
}

function open(sealed: string): string {
  const [version, iv, tag, body] = sealed.split(":");
  if (version !== "v1" || !iv || !tag || !body) throw new Error("bad sealed value");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64")), decipher.final()]).toString("utf8");
}

type Vapid = { publicKey: string; privateKey: string };
let cached: Vapid | null = null;

async function vapid(): Promise<Vapid> {
  if (cached) return cached;
  const sql = getSql();
  const fresh = webpush.generateVAPIDKeys();
  await sql.query(`INSERT INTO app_secrets (name, value) VALUES ('vapid', $1) ON CONFLICT (name) DO NOTHING`, [
    seal(JSON.stringify(fresh)),
  ]);
  const rows = await sql.query(`SELECT value FROM app_secrets WHERE name = 'vapid'`, []);
  const stored = JSON.parse(open(String((rows[0] as Record<string, unknown>).value))) as Vapid;
  cached = stored;
  return stored;
}

export async function vapidPublicKey(): Promise<string> {
  return (await vapid()).publicKey;
}

export type PushSubscriptionInput = { endpoint: string; p256dh: string; auth: string };

export function readSubscription(body: Record<string, unknown>): PushSubscriptionInput | null {
  const sub = (body.subscription ?? body) as Record<string, unknown>;
  const keys = (sub.keys ?? {}) as Record<string, unknown>;
  const endpoint = typeof sub.endpoint === "string" ? sub.endpoint : "";
  const p256dh = typeof keys.p256dh === "string" ? keys.p256dh : "";
  const auth = typeof keys.auth === "string" ? keys.auth : "";
  if (!endpoint.startsWith("https://") || endpoint.length > 1000 || !p256dh || p256dh.length > 200 || !auth || auth.length > 100) return null;
  return { endpoint, p256dh, auth };
}

export async function saveSubscription(storeId: string, sub: PushSubscriptionInput, userAgent: string): Promise<void> {
  await getSql().query(
    `INSERT INTO push_subscriptions (store_id, endpoint, p256dh, auth, user_agent)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (endpoint) DO UPDATE SET store_id = EXCLUDED.store_id, p256dh = EXCLUDED.p256dh,
       auth = EXCLUDED.auth, user_agent = EXCLUDED.user_agent`,
    [storeId, sub.endpoint, sub.p256dh, sub.auth, userAgent.slice(0, 300)],
  );
}

export async function removeSubscription(storeId: string, endpoint: string): Promise<void> {
  await getSql().query(`DELETE FROM push_subscriptions WHERE store_id = $1 AND endpoint = $2`, [storeId, endpoint]);
}

export async function hasSubscription(storeId: string, endpoint: string): Promise<boolean> {
  const rows = await getSql().query(`SELECT 1 FROM push_subscriptions WHERE store_id = $1 AND endpoint = $2`, [storeId, endpoint]);
  return rows.length > 0;
}

/** web-push only accepts an https: or mailto: contact; local dev URLs are http. */
function vapidSubject(): string {
  const url = process.env.NEXT_PUBLIC_APP_URL ?? "";
  return url.startsWith("https://") ? url : "https://salesrescue.com";
}

export type PushMessage = { title: string; body: string; url: string; tag?: string };

/** Sends to every device of a shop; drops devices the push service says are gone. */
export async function pushToStore(storeId: string, message: PushMessage): Promise<number> {
  const sql = getSql();
  const app = fcmToStore(storeId, message).catch(() => 0);
  const rows = (await sql.query(`SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE store_id = $1 LIMIT 20`, [
    storeId,
  ])) as Record<string, unknown>[];
  if (!rows.length) return app;
  const keys = await vapid();
  const options = {
    vapidDetails: { subject: vapidSubject(), ...keys },
    TTL: 6 * 60 * 60,
    urgency: "high" as const,
    timeout: 8000,
  };
  const payload = JSON.stringify(message);
  let sent = 0;
  await Promise.all(
    rows.map(async (row) => {
      try {
        await webpush.sendNotification(
          { endpoint: String(row.endpoint), keys: { p256dh: String(row.p256dh), auth: String(row.auth) } },
          payload,
          options,
        );
        sent += 1;
        await sql.query(`UPDATE push_subscriptions SET last_sent_at = now() WHERE id = $1`, [row.id]);
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await sql.query(`DELETE FROM push_subscriptions WHERE id = $1`, [row.id]);
        else console.warn("push failed", status ?? (error as Error).message);
      }
    }),
  );
  return sent + (await app);
}

const QUIET_SOURCES = new Set(["manual", "paste"]);

/** Called when a lead is first created; never throws and never delays the caller. */
export function announceNewLead(lead: LeadRecord): void {
  if (QUIET_SOURCES.has(lead.source ?? "")) return;
  // On the 1-page order link the lead is saved as incomplete while the buyer is still typing
  // (phone risk check). Wait for the finished order instead of alerting mid-form.
  if (lead.status === "incomplete" && (lead.source === "facebook" || lead.source === "landing")) return;
  sendLeadAlert(lead);
}

/** The buyer left the 1-page order link without finishing: alert the shop once. */
export function announceLeftOrder(lead: LeadRecord): void {
  if (lead.status !== "incomplete") return;
  sendLeadAlert(lead);
}

function sendLeadAlert(lead: LeadRecord): void {
  const incomplete = lead.status === "incomplete";
  const value = lead.cartValue > 0 ? `৳${lead.cartValue.toLocaleString("en-US")}` : "";
  const message: PushMessage = {
    title: incomplete ? "নতুন অসম্পূর্ণ অর্ডার" : lead.status === "blocked" ? "ঝুঁকিপূর্ণ অর্ডার আটকানো হয়েছে" : "নতুন অর্ডার",
    body: [lead.customerName || lead.phoneNormalized, value, lead.productSummary].filter(Boolean).join(" · "),
    url: "/dashboard?tab=leads&source=push",
    tag: `lead-${lead.id}`,
  };
  void pushToStore(lead.storeId, message).catch(() => undefined);
}
