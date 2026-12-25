import "server-only";

import { createHash } from "node:crypto";
import type { AdInfo } from "@/lib/ad-info";
import { metaPhone } from "@/lib/fb-capi";

/**
 * SalesRescue's own Facebook pixel (not a shop's). Pixel ID is public; the Conversions API token is a secret
 * the owner sets in hPanel. Without them nothing is sent and nothing breaks.
 *   SR_META_PIXEL_ID, SR_META_CAPI_TOKEN, optional SR_META_TEST_CODE (Events Manager test code)
 */
const GRAPH = "https://graph.facebook.com/v21.0";

export function sitePixelId(): string {
  const id = (process.env.SR_META_PIXEL_ID ?? "").trim();
  return /^\d{5,20}$/.test(id) ? id : "";
}

const sha = (v: string) => createHash("sha256").update(v.trim().toLowerCase()).digest("hex");

type Person = { phone?: string | null; email?: string | null; externalId: string; ad?: AdInfo | null };

/** Sends one event to our own pixel. Never throws; returns false when it was not sent. */
export async function sendSiteEvent(
  name: "CompleteRegistration" | "Purchase" | "StartTrial",
  eventId: string,
  person: Person,
  custom: Record<string, unknown> = {},
): Promise<boolean> {
  const pixelId = sitePixelId();
  const token = (process.env.SR_META_CAPI_TOKEN ?? "").trim();
  if (!pixelId || !token) return false;
  const user: Record<string, unknown> = { country: [sha("bd")], external_id: [sha(person.externalId)] };
  const ph = metaPhone(person.phone);
  if (ph) user.ph = [sha(ph)];
  if (person.email) user.em = [sha(person.email)];
  const ad = person.ad;
  if (ad?.ip) user.client_ip_address = ad.ip;
  if (ad?.ua) user.client_user_agent = ad.ua;
  if (ad?.fbc) user.fbc = ad.fbc;
  if (ad?.fbp) user.fbp = ad.fbp;
  const event = {
    event_name: name,
    event_time: Math.floor(Date.now() / 1000),
    event_id: eventId,
    action_source: "website",
    event_source_url: ad?.url || "https://salesrescue.com/signup",
    user_data: user,
    custom_data: { currency: "BDT", ...custom },
  };
  const test = (process.env.SR_META_TEST_CODE ?? "").trim();
  try {
    const res = await fetch(`${GRAPH}/${pixelId}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: [event], access_token: token, ...(test ? { test_event_code: test } : {}) }),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok) console.error("site capi", name, res.status, (await res.text().catch(() => "")).slice(0, 200));
    return res.ok;
  } catch (e) {
    console.error("site capi", name, e instanceof Error ? e.message : e);
    return false;
  }
}

/** Browser event ids are made on the page so the pixel and the server event count once. */
export function cleanEventId(value: unknown, fallback: string): string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(value) ? value : fallback;
}
