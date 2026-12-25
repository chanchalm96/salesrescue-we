import "server-only";

import { requestClientIp } from "@/lib/courier-access";
import { getSql } from "@/lib/db";

/** What we know about the ad click behind an order (saved in leads.ad_info). */
export type AdInfo = {
  fbclid?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  url?: string;
  fbc?: string;
  fbp?: string;
  ip?: string;
  ua?: string;
};

const FIELDS = ["fbclid", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "url", "fbc", "fbp"] as const;

export function adInfoFromRequest(body: Record<string, unknown>, request: Request): AdInfo {
  const raw = body.ad && typeof body.ad === "object" ? (body.ad as Record<string, unknown>) : {};
  const info: AdInfo = {};
  for (const f of FIELDS) {
    const v = raw[f];
    if (typeof v === "string" && v.trim()) info[f] = v.trim().slice(0, f === "url" ? 500 : 300);
  }
  const ip = requestClientIp(request);
  if (ip && ip !== "unknown") info.ip = ip.slice(0, 64);
  const ua = request.headers.get("user-agent");
  if (ua) info.ua = ua.slice(0, 400);
  return info;
}

export async function saveAdInfo(storeId: string, leadId: string, info: AdInfo): Promise<void> {
  if (!Object.keys(info).length) return;
  await getSql().query(`UPDATE leads SET ad_info = $3::jsonb WHERE store_id = $1 AND id = $2`, [storeId, leadId, JSON.stringify(info)]);
}

/** A readable name for where an order came from. */
export function adSourceLabel(info: AdInfo | null | undefined): string {
  if (!info) return "";
  if (info.utm_campaign) return info.utm_campaign;
  if (info.fbclid || info.fbc?.includes(".")) return info.fbclid ? "Facebook বিজ্ঞাপন" : "";
  return info.utm_source ?? "";
}
