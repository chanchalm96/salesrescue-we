import "server-only";

import { getSql } from "@/lib/db";

export type AreaCourierStat = { provider: string; parcels: number; delivered: number; rate: number };

/**
 * How the shop's own parcels to one district did with each courier (last 180 days, finished parcels only).
 * Couriers with fewer than 5 finished parcels there are left out: too few to judge.
 */
export async function courierStatsForDistrict(storeId: string, district: string): Promise<AreaCourierStat[]> {
  const d = district.trim();
  if (d.length < 2) return [];
  const rows = (await getSql().query(
    `SELECT COALESCE(courier_provider, 'steadfast') AS provider,
            count(*)::int AS parcels,
            count(*) FILTER (WHERE courier_status IN ('delivered', 'partial_delivered'))::int AS delivered
       FROM leads
      WHERE store_id = $1 AND lower(district) = lower($2) AND courier_consignment_id IS NOT NULL
        AND courier_status IN ('delivered', 'partial_delivered', 'cancelled')
        AND source IS DISTINCT FROM 'test' AND courier_status_at > now() - interval '180 days'
      GROUP BY 1`,
    [storeId, d],
  )) as { provider: string; parcels: number; delivered: number }[];
  return rows
    .filter((r) => r.parcels >= 5)
    .map((r) => ({ ...r, rate: Math.round((r.delivered / r.parcels) * 100) }))
    .sort((a, b) => b.rate - a.rate);
}
