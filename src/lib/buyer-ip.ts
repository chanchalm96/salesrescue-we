import "server-only";

import { isIP } from "node:net";
import { hashIp } from "@/lib/courier-access";
import { getSql } from "@/lib/db";

/**
 * Hashed buyer IP for IP blocking (the IP itself is never stored). Only real public addresses
 * count; anything else gives undefined so it can never block a shop's customers by accident.
 */
export function buyerIpHash(ip: string | null | undefined): string | undefined {
  const value = (ip ?? "").trim();
  if (!value || isIP(value) === 0) return undefined;
  if (/^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|f[cd][0-9a-f]{2}:|fe80:)/i.test(value)) return undefined;
  return hashIp(value);
}

export async function rememberLeadIp(storeId: string, leadId: string, ipHash: string | undefined): Promise<void> {
  if (!ipHash) return;
  await getSql().query(`UPDATE leads SET ip_hash = $3 WHERE store_id = $1 AND id = $2`, [storeId, leadId, ipHash]);
}
