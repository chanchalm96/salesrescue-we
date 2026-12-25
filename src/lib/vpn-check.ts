import "server-only";

import { isIP } from "node:net";
import { getSql } from "@/lib/db";
import type { StoreRecord } from "@/lib/stores";

/**
 * Optional VPN/proxy check for order pages (stores.vpn_check, off by default). A buyer behind a
 * VPN or proxy is never turned away: they confirm the number with an SMS code (when the shop has
 * SMS set up), and the order is marked "VPN" in the panel. Any failure counts as "not a VPN",
 * so this can never cost a shop an order.
 *
 * Uses proxycheck.io: works without a key for a small daily number of checks; with
 * PROXYCHECK_API_KEY (set in hPanel) the free plan allows many more.
 */
const CACHE_MS = 6 * 60 * 60 * 1000;
const cache = new Map<string, { vpn: boolean; at: number }>();

function isPrivate(ip: string): boolean {
  return /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|f[cd][0-9a-f]{2}:|fe80:)/i.test(ip);
}

export async function isVpnIp(ip: string): Promise<boolean> {
  if (!ip || isIP(ip) === 0 || isPrivate(ip)) return false;
  const hit = cache.get(ip);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.vpn;
  try {
    const key = process.env.PROXYCHECK_API_KEY?.trim();
    const url = `https://proxycheck.io/v2/${encodeURIComponent(ip)}?vpn=1${key ? `&key=${encodeURIComponent(key)}` : ""}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(2500), cache: "no-store" });
    if (!res.ok) return false;
    const data = (await res.json()) as Record<string, unknown>;
    const entry = data[ip] as { proxy?: string } | undefined;
    const vpn = data.status === "ok" || data.status === "warning" ? entry?.proxy === "yes" : false;
    if (cache.size > 5000) cache.clear();
    cache.set(ip, { vpn, at: Date.now() });
    return vpn;
  } catch {
    return false;
  }
}

/** True when the shop turned the check on and this buyer's IP is a VPN or proxy. */
export async function buyerOnVpn(store: StoreRecord, ip: string | undefined): Promise<boolean> {
  return store.vpnCheck && ip ? isVpnIp(ip) : false;
}

export function smsReady(store: StoreRecord): boolean {
  return store.smsProvider !== "none" && Boolean(store.smsApiKey);
}

export async function markLeadFromVpn(storeId: string, leadId: string): Promise<void> {
  await getSql().query(`UPDATE leads SET from_vpn = true WHERE store_id = $1 AND id = $2`, [storeId, leadId]);
}
