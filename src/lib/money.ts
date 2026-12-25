import "server-only";

import { getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";

/**
 * COD money and profit, built only from parcels booked through SalesRescue.
 *
 * A parcel's delivery charge is what Steadfast reported in its webhook; until then it is the shop's
 * own estimate (Dhaka / outside Dhaka). A delivered parcel brings in its collected COD minus the
 * charge; a returned one costs its charge. Parcels the shop has marked as paid out belong to a
 * settlement, so "with the courier" is only what hasn't been paid yet.
 */

const DELIVERED = `('delivered', 'partial_delivered')`;
const RETURNED = `('cancelled')`;
const FINAL = `('delivered', 'partial_delivered', 'cancelled')`;
const CHARGE = `COALESCE(l.courier_charge, CASE WHEN l.is_dhaka THEN s.charge_dhaka ELSE s.charge_outside END)`;
const COLLECTED = `COALESCE(l.courier_collected, l.courier_cod, 0)`;
const NET = `(CASE WHEN l.courier_status IN ${DELIVERED} THEN ${COLLECTED} ELSE 0 END - ${CHARGE})`;

export type MoneyCosts = { productCostPct: number; packCost: number; chargeDhaka: number; chargeOutside: number };

export type MoneySummary = {
  due: number;
  dueDelivered: number;
  dueReturned: number;
  dueEstimated: number;
  transitCount: number;
  transitCod: number;
  lastSettledAt: string | null;
};

export type Settlement = { id: string; expected: number; received: number; parcels: number; note: string | null; createdAt: string; undoable: boolean };

export type MonthProfit = {
  month: string;
  delivered: number;
  returned: number;
  sales: number;
  deliveryCost: number;
  returnCost: number;
  productCost: number;
  /** Delivered orders whose product cost is the supplier price written on the lead. */
  supplierOrders: number;
  packCost: number;
  adSpend: number;
  otherCost: number;
  /** Each ad or other expense written down this month, newest day first. */
  expenses: Expense[];
  profit: number;
  returnRate: number | null;
};

const num = (value: unknown) => Math.round(Number(value ?? 0)) || 0;

export type ExpenseKind = "ad" | "other";
export type Expense = { id: string; date: string; kind: ExpenseKind; amount: number; note: string | null; campaign: string | null };

function monthOf(date: string): string {
  return date.slice(0, 7);
}

/** Puts the month's totals back in step with its written-down expenses. */
async function syncMonthTotals(storeId: string, month: string): Promise<void> {
  await getSql().query(
    `INSERT INTO store_month_costs (store_id, month, ad_spend, other_cost)
     SELECT $1, $2::date,
       COALESCE(SUM(amount) FILTER (WHERE kind = 'ad'), 0),
       COALESCE(SUM(amount) FILTER (WHERE kind = 'other'), 0)
     FROM store_expenses WHERE store_id = $1 AND spent_on >= $2::date AND spent_on < ($2::date + interval '1 month')
     ON CONFLICT (store_id, month) DO UPDATE SET ad_spend = EXCLUDED.ad_spend, other_cost = EXCLUDED.other_cost`,
    [storeId, `${month}-01`],
  );
}

/**
 * Writes down one ad or other expense. The first entry in a month that already had a total typed
 * in the old single box keeps that total as an entry on the 1st, so nothing typed before is lost.
 */
export async function addExpense(storeId: string, input: { date: string; kind: ExpenseKind; amount: number; note: string | null; campaign?: string | null }): Promise<string> {
  const month = monthOf(input.date);
  const sql = getSql();
  const existing = (await sql.query(
    `SELECT
       (SELECT COUNT(*) FROM store_expenses WHERE store_id = $1 AND spent_on >= $2::date AND spent_on < ($2::date + interval '1 month')) AS n,
       (SELECT ad_spend FROM store_month_costs WHERE store_id = $1 AND month = $2::date) AS ad,
       (SELECT other_cost FROM store_month_costs WHERE store_id = $1 AND month = $2::date) AS other`,
    [storeId, `${month}-01`],
  )) as Record<string, unknown>[];
  const row = existing[0] ?? {};
  if (num(row.n) === 0) {
    for (const [kind, amount] of [
      ["ad", num(row.ad)],
      ["other", num(row.other)],
    ] as const) {
      if (amount > 0) {
        await sql.query(`INSERT INTO store_expenses (store_id, spent_on, kind, amount, note) VALUES ($1, $2::date, $3, $4, $5)`, [
          storeId,
          `${month}-01`,
          kind,
          amount,
          "আগে লেখা মোট",
        ]);
      }
    }
  }
  const inserted = (await sql.query(
    `INSERT INTO store_expenses (store_id, spent_on, kind, amount, note, campaign) VALUES ($1, $2::date, $3, $4, $5, $6) RETURNING id`,
    [storeId, input.date, input.kind, input.amount, input.note, input.kind === "ad" ? input.campaign || null : null],
  )) as { id: string }[];
  await syncMonthTotals(storeId, month);
  return String(inserted[0]?.id ?? "");
}

export async function deleteExpense(storeId: string, id: string): Promise<void> {
  const rows = (await getSql().query(`DELETE FROM store_expenses WHERE store_id = $1 AND id = $2 RETURNING to_char(spent_on, 'YYYY-MM-DD') AS day`, [
    storeId,
    id,
  ])) as { day: string }[];
  if (!rows[0]) throw new HttpError(404, "খরচটি পাওয়া যায়নি।");
  await syncMonthTotals(storeId, monthOf(rows[0].day));
}

async function monthExpenses(storeId: string, month: string): Promise<Expense[]> {
  const rows = (await getSql().query(
    `SELECT id, to_char(spent_on, 'YYYY-MM-DD') AS day, kind, amount, note, campaign FROM store_expenses
     WHERE store_id = $1 AND spent_on >= $2::date AND spent_on < ($2::date + interval '1 month')
     ORDER BY spent_on DESC, created_at DESC LIMIT 300`,
    [storeId, `${month}-01`],
  )) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: String(row.id),
    date: String(row.day),
    kind: row.kind === "ad" ? "ad" : "other",
    amount: num(row.amount),
    note: row.note ? String(row.note) : null,
    campaign: row.campaign ? String(row.campaign) : null,
  }));
}

/** One row of "which ad brought which sales": orders that arrived this month, by campaign. */
export type AdRow = { key: string; orders: number; delivered: number; returned: number; revenue: number; spend: number };
export type AdReport = { rows: AdRow[]; unassignedSpend: number; totalSpend: number; totalRevenue: number; tracked: number };

/**
 * Orders from the order link and landing pages carry the ad click (utm_campaign or fbclid).
 * key: the campaign name, "__fb" for a Facebook ad click without a name, "__none" for the rest.
 * Revenue is money from delivered parcels; spend comes from ad expenses written for that campaign.
 */
export async function adReport(storeId: string, month: string): Promise<AdReport> {
  const sql = getSql();
  const [rows, spend] = await Promise.all([
    sql.query(
      `SELECT COALESCE(NULLIF(ad_info->>'utm_campaign', ''),
                       CASE WHEN ad_info ? 'fbclid' OR ad_info->>'utm_source' ILIKE '%facebook%' OR ad_info->>'utm_source' ILIKE 'fb%' THEN '__fb' END,
                       '__none') AS key,
              COUNT(*)::int AS orders,
              COUNT(*) FILTER (WHERE courier_status IN ('delivered', 'partial_delivered'))::int AS delivered,
              COUNT(*) FILTER (WHERE courier_status = 'cancelled')::int AS returned,
              COALESCE(SUM(CASE WHEN courier_status IN ('delivered', 'partial_delivered')
                                THEN COALESCE(courier_collected, NULLIF(courier_cod, 0), cart_value) END), 0)::bigint AS revenue
         FROM leads
        WHERE store_id = $1 AND source IS DISTINCT FROM 'test' AND status NOT IN ('incomplete', 'blocked')
          AND (created_at AT TIME ZONE 'Asia/Dhaka') >= $2::date
          AND (created_at AT TIME ZONE 'Asia/Dhaka') < ($2::date + interval '1 month')
        GROUP BY 1`,
      [storeId, `${month}-01`],
    ),
    sql.query(
      `SELECT COALESCE(campaign, '') AS campaign, SUM(amount)::bigint AS spend FROM store_expenses
        WHERE store_id = $1 AND kind = 'ad' AND spent_on >= $2::date AND spent_on < ($2::date + interval '1 month')
        GROUP BY 1`,
      [storeId, `${month}-01`],
    ),
  ]);
  const spendBy = new Map((spend as Record<string, unknown>[]).map((r) => [String(r.campaign), num(r.spend)]));
  const out: AdRow[] = (rows as Record<string, unknown>[]).map((r) => {
    const key = String(r.key);
    const s = spendBy.get(key) ?? 0;
    spendBy.delete(key);
    return { key, orders: num(r.orders), delivered: num(r.delivered), returned: num(r.returned), revenue: num(r.revenue), spend: s };
  });
  // Spend written for a campaign that brought no order this month still shows.
  for (const [key, s] of spendBy) if (key) out.push({ key, orders: 0, delivered: 0, returned: 0, revenue: 0, spend: s });
  const order = (k: string) => (k === "__none" ? 2 : k === "__fb" ? 1 : 0);
  out.sort((a, b) => order(a.key) - order(b.key) || b.revenue - a.revenue || b.orders - a.orders);
  const totalSpend = (spend as Record<string, unknown>[]).reduce((n, r) => n + num(r.spend), 0);
  return {
    rows: out,
    unassignedSpend: spendBy.get("") ?? 0,
    totalSpend,
    totalRevenue: out.reduce((n, r) => n + r.revenue, 0),
    tracked: out.filter((r) => r.key !== "__none").reduce((n, r) => n + r.orders, 0),
  };
}

/** "2026-12" for the current month in Bangladesh time, or the given month if it's valid and not in the future. */
export function pickMonth(raw: string | null | undefined, now = new Date()): string {
  const bd = new Date(now.getTime() + 6 * 3600 * 1000);
  const current = `${bd.getUTCFullYear()}-${String(bd.getUTCMonth() + 1).padStart(2, "0")}`;
  if (!raw || !/^\d{4}-(0[1-9]|1[0-2])$/.test(raw)) return current;
  return raw > current || raw < "2024-01" ? current : raw;
}

export async function moneyCosts(storeId: string): Promise<MoneyCosts> {
  const rows = (await getSql().query(`SELECT product_cost_pct, pack_cost, charge_dhaka, charge_outside FROM stores WHERE id = $1`, [storeId])) as Record<string, unknown>[];
  const row = rows[0] ?? {};
  return {
    productCostPct: num(row.product_cost_pct),
    packCost: num(row.pack_cost),
    chargeDhaka: num(row.charge_dhaka ?? 60),
    chargeOutside: num(row.charge_outside ?? 110),
  };
}

export async function saveMoneyCosts(storeId: string, costs: MoneyCosts): Promise<void> {
  await getSql().query(
    `UPDATE stores SET product_cost_pct = $2, pack_cost = $3, charge_dhaka = $4, charge_outside = $5 WHERE id = $1`,
    [storeId, costs.productCostPct, costs.packCost, costs.chargeDhaka, costs.chargeOutside],
  );
}

export async function moneySummary(storeId: string): Promise<MoneySummary> {
  const rows = (await getSql().query(
    `SELECT
       COALESCE(SUM(${NET}) FILTER (WHERE l.courier_status IN ${FINAL} AND l.cod_settlement_id IS NULL), 0) AS due,
       COUNT(*) FILTER (WHERE l.courier_status IN ${DELIVERED} AND l.cod_settlement_id IS NULL) AS due_delivered,
       COUNT(*) FILTER (WHERE l.courier_status IN ${RETURNED} AND l.cod_settlement_id IS NULL) AS due_returned,
       COUNT(*) FILTER (WHERE l.courier_status IN ${FINAL} AND l.cod_settlement_id IS NULL AND l.courier_charge IS NULL) AS due_estimated,
       COUNT(*) FILTER (WHERE COALESCE(l.courier_status, '') NOT IN ${FINAL} AND COALESCE(l.courier_status, '') NOT IN ('booking', 'failed', '')) AS transit_count,
       COALESCE(SUM(l.courier_cod) FILTER (WHERE COALESCE(l.courier_status, '') NOT IN ${FINAL} AND COALESCE(l.courier_status, '') NOT IN ('booking', 'failed', '')), 0) AS transit_cod,
       (SELECT MAX(created_at) FROM cod_settlements c WHERE c.store_id = $1) AS last_settled
     FROM leads l JOIN stores s ON s.id = l.store_id
     WHERE l.store_id = $1 AND l.courier_consignment_id IS NOT NULL`,
    [storeId],
  )) as Record<string, unknown>[];
  const row = rows[0] ?? {};
  return {
    due: num(row.due),
    dueDelivered: num(row.due_delivered),
    dueReturned: num(row.due_returned),
    dueEstimated: num(row.due_estimated),
    transitCount: num(row.transit_count),
    transitCod: num(row.transit_cod),
    lastSettledAt: row.last_settled ? new Date(String(row.last_settled)).toISOString() : null,
  };
}

export async function listSettlements(storeId: string): Promise<Settlement[]> {
  const rows = (await getSql().query(
    `SELECT id, expected, received, parcels, note, created_at,
       (created_at > now() - interval '23 hours' AND ROW_NUMBER() OVER (ORDER BY created_at DESC) = 1) AS undoable
     FROM cod_settlements WHERE store_id = $1 ORDER BY created_at DESC LIMIT 12`,
    [storeId],
  )) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: String(row.id),
    expected: num(row.expected),
    received: num(row.received),
    parcels: num(row.parcels),
    note: (row.note as string | null) ?? null,
    createdAt: new Date(String(row.created_at)).toISOString(),
    undoable: row.undoable === true,
  }));
}

/**
 * The shop got a payout: every finished, unpaid parcel joins one settlement. "received" is what
 * actually arrived, so a short payment shows up as a difference instead of being hidden.
 */
export async function settleCod(storeId: string, received: number | null, note: string): Promise<Settlement> {
  const rows = (await getSql().query(
    `WITH picked AS (
       SELECT l.id, ${NET} AS net
       FROM leads l JOIN stores s ON s.id = l.store_id
       WHERE l.store_id = $1 AND l.courier_consignment_id IS NOT NULL
         AND l.courier_status IN ${FINAL} AND l.cod_settlement_id IS NULL
     ), ins AS (
       INSERT INTO cod_settlements (store_id, expected, received, parcels, note)
       SELECT $1, COALESCE(SUM(net), 0), COALESCE($2::int, COALESCE(SUM(net), 0)), COUNT(*), NULLIF($3, '')
       FROM picked HAVING COUNT(*) > 0
       RETURNING id, expected, received, parcels, note, created_at
     ), upd AS (
       UPDATE leads SET cod_settlement_id = ins.id FROM ins WHERE leads.id IN (SELECT id FROM picked) RETURNING leads.id
     )
     SELECT ins.*, (SELECT COUNT(*) FROM upd) AS marked FROM ins`,
    [storeId, received, note],
  )) as Record<string, unknown>[];
  const row = rows[0];
  if (!row) throw new HttpError(400, "হিসাব মেলানোর মতো কোনো পার্সেল নেই। ডেলিভারি বা ফেরত হলে এখানে আসবে।");
  return {
    id: String(row.id),
    expected: num(row.expected),
    received: num(row.received),
    parcels: num(row.parcels),
    note: (row.note as string | null) ?? null,
    createdAt: new Date(String(row.created_at)).toISOString(),
    undoable: true,
  };
}

/** Undo the latest settlement (a mistaken tap), only within a day. Its parcels go back to "with the courier". */
export async function undoSettlement(storeId: string, settlementId: string): Promise<void> {
  const rows = (await getSql().query(
    `WITH target AS (
       SELECT id FROM cod_settlements
       WHERE store_id = $1 AND id = $2 AND created_at > now() - interval '24 hours'
         AND id = (SELECT id FROM cod_settlements WHERE store_id = $1 ORDER BY created_at DESC LIMIT 1)
     ), freed AS (
       UPDATE leads SET cod_settlement_id = NULL WHERE store_id = $1 AND cod_settlement_id IN (SELECT id FROM target) RETURNING id
     )
     DELETE FROM cod_settlements WHERE id IN (SELECT id FROM target) RETURNING id`,
    [storeId, settlementId],
  )) as Record<string, unknown>[];
  if (!rows[0]) throw new HttpError(400, "শুধু সবশেষ হিসাবটা ২৪ ঘণ্টার মধ্যে বাতিল করা যায়।");
}

export async function saveMonthCosts(storeId: string, month: string, adSpend: number, otherCost: number): Promise<void> {
  await getSql().query(
    `INSERT INTO store_month_costs (store_id, month, ad_spend, other_cost) VALUES ($1, $2::date, $3, $4)
     ON CONFLICT (store_id, month) DO UPDATE SET ad_spend = EXCLUDED.ad_spend, other_cost = EXCLUDED.other_cost`,
    [storeId, `${month}-01`, adSpend, otherCost],
  );
}

/** One month's profit by the day each parcel finished (Bangladesh time). */
export async function monthProfit(storeId: string, month: string, costs: MoneyCosts): Promise<MonthProfit> {
  const start = `${month}-01`;
  const expenses = await monthExpenses(storeId, month);
  const rows = (await getSql().query(
    `SELECT
       COUNT(*) FILTER (WHERE l.courier_status IN ${DELIVERED}) AS delivered,
       COUNT(*) FILTER (WHERE l.courier_status IN ${RETURNED}) AS returned,
       COALESCE(SUM(${COLLECTED}) FILTER (WHERE l.courier_status IN ${DELIVERED}), 0) AS sales,
       COALESCE(SUM(l.supplier_cost) FILTER (WHERE l.courier_status IN ${DELIVERED} AND l.supplier_cost IS NOT NULL), 0) AS supplier_cost,
       COALESCE(SUM(${COLLECTED}) FILTER (WHERE l.courier_status IN ${DELIVERED} AND l.supplier_cost IS NULL), 0) AS pct_sales,
       COUNT(*) FILTER (WHERE l.courier_status IN ${DELIVERED} AND l.supplier_cost IS NOT NULL) AS supplier_orders,
       COALESCE(SUM(${CHARGE}) FILTER (WHERE l.courier_status IN ${DELIVERED}), 0) AS delivery_cost,
       COALESCE(SUM(${CHARGE}) FILTER (WHERE l.courier_status IN ${RETURNED}), 0) AS return_cost,
       (SELECT ad_spend FROM store_month_costs m WHERE m.store_id = $1 AND m.month = $2::date) AS ad_spend,
       (SELECT other_cost FROM store_month_costs m WHERE m.store_id = $1 AND m.month = $2::date) AS other_cost
     FROM leads l JOIN stores s ON s.id = l.store_id
     WHERE l.store_id = $1 AND l.courier_consignment_id IS NOT NULL AND l.courier_status IN ${FINAL}
       AND (l.courier_status_at AT TIME ZONE 'Asia/Dhaka') >= $2::date
       AND (l.courier_status_at AT TIME ZONE 'Asia/Dhaka') < ($2::date + interval '1 month')`,
    [storeId, start],
  )) as Record<string, unknown>[];
  const row = rows[0] ?? {};
  const delivered = num(row.delivered);
  const returned = num(row.returned);
  const sales = num(row.sales);
  const deliveryCost = num(row.delivery_cost);
  const returnCost = num(row.return_cost);
  // Orders with the supplier's price written down use it; the rest use the shop's product cost %.
  const supplierOrders = num(row.supplier_orders);
  const productCost = num(row.supplier_cost) + Math.round((num(row.pct_sales) * costs.productCostPct) / 100);
  const packCost = costs.packCost * (delivered + returned);
  const adSpend = num(row.ad_spend);
  const otherCost = num(row.other_cost);
  return {
    month,
    delivered,
    returned,
    sales,
    deliveryCost,
    returnCost,
    productCost,
    supplierOrders,
    packCost,
    adSpend,
    otherCost,
    expenses,
    profit: sales - deliveryCost - returnCost - productCost - packCost - adSpend - otherCost,
    returnRate: delivered + returned > 0 ? Math.round((returned / (delivered + returned)) * 100) : null,
  };
}
