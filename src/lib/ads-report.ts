import "server-only";

import { getSql } from "@/lib/db";

export type AdsRow = { campaign: string; content: string; signups: number; trials: number; paid: number; revenue: number };

/**
 * Where new shops came from over the last N days (our own ads), and how many of them paid.
 * Campaign: utm_campaign, else "Facebook (নাম ছাড়া)" for a click with fbclid, else "সরাসরি / অন্যান্য".
 */
export async function adsReport(days: number): Promise<{ rows: AdsRow[]; totals: AdsRow }> {
  const rows = (await getSql().query(
    `WITH s AS (
       SELECT st.id, st.trial_used,
              COALESCE(NULLIF(st.signup_ad->>'utm_campaign', ''),
                       CASE WHEN st.signup_ad ? 'fbclid' OR COALESCE(st.signup_ad->>'utm_source', '') ILIKE 'f%' THEN 'Facebook (নাম ছাড়া)' ELSE 'সরাসরি / অন্যান্য' END) AS campaign,
              COALESCE(st.signup_ad->>'utm_content', '') AS content
       FROM stores st
       WHERE st.created_at > now() - ($1::int * interval '1 day')
     )
     SELECT s.campaign, s.content, count(*)::int AS signups,
            count(*) FILTER (WHERE s.trial_used)::int AS trials,
            count(DISTINCT p.store_id)::int AS paid,
            COALESCE(sum(p.amount), 0)::int AS revenue
     FROM s LEFT JOIN payments p ON p.store_id = s.id AND p.status = 'approved'
     GROUP BY s.campaign, s.content
     ORDER BY signups DESC, s.campaign`,
    [days],
  )) as Record<string, unknown>[];
  const list: AdsRow[] = rows.map((r) => ({
    campaign: String(r.campaign),
    content: String(r.content ?? ""),
    signups: Number(r.signups),
    trials: Number(r.trials),
    paid: Number(r.paid),
    revenue: Number(r.revenue),
  }));
  const totals = list.reduce<AdsRow>(
    (t, r) => ({ ...t, signups: t.signups + r.signups, trials: t.trials + r.trials, paid: t.paid + r.paid, revenue: t.revenue + r.revenue }),
    { campaign: "", content: "", signups: 0, trials: 0, paid: 0, revenue: 0 },
  );
  return { rows: list, totals };
}
