import "server-only";

import { leadLimitEmail, planEndedEmail, planEndingEmail, sendOwnerEmail, trialNudgeEmail } from "@/lib/account-emails";
import { GRACE_DAYS } from "@/lib/billing";
import { getSql } from "@/lib/db";
import { overviewStats } from "@/lib/leads";
import { pushToStore } from "@/lib/push";
import { SETUP_STEP_BN, setupSteps } from "@/lib/setup-steps";
import { findStoreById } from "@/lib/stores";

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
let lastRun = 0;

/** Marks an email as sent; false when it already went out before. */
async function claim(storeId: string, kind: string, ref: string): Promise<boolean> {
  const rows = await getSql().query(
    `INSERT INTO email_log (store_id, kind, ref) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING store_id`,
    [storeId, kind, ref],
  );
  return Array.isArray(rows) && rows.length > 0;
}

/**
 * Plan-ending, plan-ended and lead-limit emails for every shop. Each email goes out once
 * (email_log). Safe to call often: it runs at most once an hour across all servers.
 */
export async function runAccountReminders(force = false): Promise<{ ran: boolean; sent: number }> {
  const now = Date.now();
  if (!force && now - lastRun < HOUR_MS) return { ran: false, sent: 0 };
  lastRun = now;
  const sql = getSql();
  if (!force) {
    const hourKey = new Date(now).toISOString().slice(0, 13);
    const gate = await sql.query(
      `INSERT INTO public_rate_limits (ip_hash, day_key, count) VALUES ('email-sweep', $1, 1) ON CONFLICT DO NOTHING RETURNING count`,
      [hourKey],
    );
    if (!Array.isArray(gate) || gate.length === 0) return { ran: false, sent: 0 };
  }
  const rows = (await sql.query(
    `SELECT s.id, s.name, s.owner_name, s.email, s.paid_until,
       COALESCE(pl.is_trial, false) AS is_trial, pl.lead_limit,
       EXISTS (SELECT 1 FROM payments p WHERE p.store_id = s.id AND p.status = 'pending') AS has_pending,
       CASE WHEN pl.lead_limit IS NULL THEN 0 ELSE (
         SELECT COUNT(*)::int FROM leads l
         WHERE l.store_id = s.id AND l.source IS DISTINCT FROM 'test'
           AND l.created_at >= (CASE WHEN pl.is_trial THEN s.created_at
             ELSE date_trunc('month', now() AT TIME ZONE 'Asia/Dhaka') AT TIME ZONE 'Asia/Dhaka' END)
       ) END AS used,
       to_char(now() AT TIME ZONE 'Asia/Dhaka', 'YYYY-MM') AS month_key
     FROM stores s
     LEFT JOIN plans pl ON pl.id = s.plan_id
     WHERE NOT s.suspended AND s.email <> '' AND s.paid_until IS NOT NULL
       AND s.paid_until > now() - ($1::int * interval '1 day')
       AND (s.paid_until < now() + interval '4 days' OR pl.lead_limit IS NOT NULL)`,
    [GRACE_DAYS],
  )) as Record<string, unknown>[];
  let sent = 0;
  for (const row of rows) {
    const id = String(row.id);
    const owner = { email: String(row.email ?? ""), name: String(row.name ?? ""), ownerName: row.owner_name ? String(row.owner_name) : null };
    if (!owner.email) continue;
    const paidUntil = new Date(String(row.paid_until));
    const ref = paidUntil.toISOString().slice(0, 10);
    const trial = row.is_trial === true;
    const left = paidUntil.getTime() - now;
    try {
      if (row.has_pending !== true) {
        if (left > 0 && left <= 3 * DAY_MS) {
          const daysLeft = Math.max(1, Math.ceil(left / DAY_MS));
          const kind = daysLeft <= 1 ? "ending1" : "ending3";
          if (await claim(id, kind, ref)) {
            sendOwnerEmail(owner, planEndingEmail(owner, { trial, daysLeft, paidUntil: paidUntil.toISOString() }));
            sent += 1;
          }
        } else if (left <= 0 && -left < GRACE_DAYS * DAY_MS) {
          if (await claim(id, "ended", ref)) {
            const graceDays = Math.max(1, Math.ceil((GRACE_DAYS * DAY_MS + left) / DAY_MS));
            sendOwnerEmail(owner, planEndedEmail(owner, { trial, graceDays }));
            sent += 1;
          }
        }
      }
      const limit = row.lead_limit === null || row.lead_limit === undefined ? null : Number(row.lead_limit);
      const used = Number(row.used ?? 0);
      if (limit && limit > 0 && left > 0 && used >= limit * 0.8) {
        const full = used >= limit;
        const period = trial ? `trial-${ref}` : String(row.month_key);
        if (await claim(id, full ? "limit100" : "limit80", period)) {
          sendOwnerEmail(owner, leadLimitEmail(owner, { used, limit, full, trial }));
          sent += 1;
        }
      }
    } catch (error) {
      console.error("reminder failed", id, error instanceof Error ? error.message : error);
    }
  }
  sent += await runTrialNudges(now).catch((error) => {
    console.error("trial nudges", error instanceof Error ? error.message : error);
    return 0;
  });
  return { ran: true, sent };
}

/** Day thresholds for trial nudges, newest first; a shop only ever gets the latest one due. */
const NUDGE_DAYS = [
  { day: 8 as const, after: 7 * DAY_MS + 20 * HOUR_MS },
  { day: 4 as const, after: 3 * DAY_MS + 20 * HOUR_MS },
  { day: 1 as const, after: 20 * HOUR_MS },
];

/**
 * Trial shops: an email and an app/browser notification on day 1, 4 and 8 saying which setup
 * steps are missing and, by day 8, what the trial has brought in. Nothing is sent when there is
 * nothing to say (setup done and no results yet), so nobody gets nagged.
 */
export async function runTrialNudges(now: number): Promise<number> {
  const rows = (await getSql().query(
    `SELECT s.id, s.created_at, s.paid_until
     FROM stores s JOIN plans pl ON pl.id = s.plan_id
     WHERE pl.is_trial AND NOT s.suspended AND s.email <> ''
       AND s.paid_until > now() AND s.created_at > now() - interval '9 days'
       AND s.created_at < now() - interval '20 hours'
     LIMIT 200`,
  )) as Record<string, unknown>[];
  let sent = 0;
  for (const row of rows) {
    const id = String(row.id);
    const age = now - new Date(String(row.created_at)).getTime();
    const due = NUDGE_DAYS.find((nudge) => age >= nudge.after);
    if (!due) continue;
    try {
      const ref = new Date(String(row.created_at)).toISOString().slice(0, 10);
      if (!(await claim(id, `trial${due.day}`, ref))) continue;
      const store = await findStoreById(id);
      if (!store?.email) continue;
      const [steps, stats] = await Promise.all([setupSteps(store), overviewStats(id, null)]);
      const missing = steps.filter((step) => !step.done).map((step) => SETUP_STEP_BN[step.key]);
      const value = stats.recoveredValue > 0 || stats.highRisk > 0;
      if (!missing.length && !(due.day === 8 && value)) continue;
      const daysLeft = Math.ceil((new Date(String(row.paid_until)).getTime() - now) / DAY_MS);
      const owner = { email: store.email, name: store.name, ownerName: store.ownerName };
      const mail = trialNudgeEmail(owner, {
        day: due.day,
        daysLeft,
        missing,
        recoveredValue: stats.recoveredValue,
        recovered: stats.recovered,
        riskCaught: stats.highRisk,
      });
      sendOwnerEmail(owner, mail);
      await pushToStore(id, {
        title: mail.subject,
        body: missing.length ? `বাকি: ${missing[0]?.title}${missing.length > 1 ? ` আর আরও ${missing.length - 1}টি` : ""}` : "ড্যাশবোর্ডে বিস্তারিত দেখুন",
        url: "/dashboard",
        tag: "trial",
      }).catch(() => 0);
      sent += 1;
    } catch (error) {
      console.error("trial nudge failed", id, error instanceof Error ? error.message : error);
    }
  }
  return sent;
}
