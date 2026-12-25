import "server-only";

import { asNumber, getSql } from "@/lib/db";

/**
 * What every SalesRescue shop together knows about a phone number: parcels delivered and returned,
 * orders marked fake, and how many shops blocked it. Only counts are shared, never which shop.
 */
export type NetworkScore = {
  /** Shops that have a result (delivered, returned, fake or blocked) for this number. */
  shops: number;
  delivered: number;
  returned: number;
  fake: number;
  blockedBy: number;
  /** Delivered share of finished parcels, 0-100; null without any finished parcel. */
  ratio: number | null;
  level: "none" | "good" | "mixed" | "bad";
};

export const EMPTY_NETWORK: NetworkScore = { shops: 0, delivered: 0, returned: 0, fake: 0, blockedBy: 0, ratio: null, level: "none" };

export function networkLevel(s: Omit<NetworkScore, "level" | "ratio">): NetworkScore["level"] {
  const finished = s.delivered + s.returned;
  if (!finished && !s.fake && !s.blockedBy) return "none";
  const bad = s.returned + s.fake * 2 + s.blockedBy * 2;
  if (s.delivered === 0) return "bad";
  if (bad === 0) return "good";
  return s.delivered >= bad * 2 ? "good" : s.delivered >= bad ? "mixed" : "bad";
}

export async function networkScore(phone: string): Promise<NetworkScore> {
  const sql = getSql();
  const [leadRows, blockRows] = await Promise.all([
    sql.query(
      `SELECT
         COUNT(DISTINCT store_id) FILTER (WHERE courier_status IN ('delivered', 'partial_delivered', 'cancelled') OR call_status = 'fake')::int AS shops,
         COUNT(*) FILTER (WHERE courier_status IN ('delivered', 'partial_delivered'))::int AS delivered,
         COUNT(*) FILTER (WHERE courier_status = 'cancelled')::int AS returned,
         COUNT(*) FILTER (WHERE call_status = 'fake')::int AS fake
       FROM leads
       WHERE phone_normalized = $1 AND source IS DISTINCT FROM 'test'`,
      [phone],
    ),
    sql.query(`SELECT COUNT(DISTINCT store_id)::int AS n FROM blacklist WHERE phone_normalized = $1`, [phone]),
  ]);
  const r = (Array.isArray(leadRows) ? leadRows[0] : undefined) as Record<string, unknown> | undefined;
  const b = (Array.isArray(blockRows) ? blockRows[0] : undefined) as Record<string, unknown> | undefined;
  const delivered = asNumber(r?.delivered, 0);
  const returned = asNumber(r?.returned, 0);
  const fake = asNumber(r?.fake, 0);
  const blockedBy = asNumber(b?.n, 0);
  const shops = Math.max(asNumber(r?.shops, 0), blockedBy);
  const finished = delivered + returned;
  const base = { shops, delivered, returned, fake, blockedBy };
  return { ...base, ratio: finished ? Math.round((delivered / finished) * 100) : null, level: networkLevel(base) };
}

/** Never lets a slow or failing query break an order or a check. */
export async function safeNetworkScore(phone: string): Promise<NetworkScore> {
  try {
    return await networkScore(phone);
  } catch {
    return EMPTY_NETWORK;
  }
}
