import { connection } from "next/server";
import { getSql } from "@/lib/db";
import { json, readJson, toErrorResponse } from "@/lib/http";
import { requirePluginStore } from "@/lib/plugin";

/**
 * The plugin's orders list asks for the current SalesRescue view of the orders on screen,
 * so the risk badge follows the panel (new threshold, confirmed, fake, blocked, cancelled).
 */
export async function POST(request: Request) {
  await connection();
  try {
    const body: Record<string, unknown> = await readJson(request).catch(() => ({}));
    const store = await requirePluginStore(request, body);
    const ids = (Array.isArray(body.orderIds) ? body.orderIds : [])
      .map((value: unknown) => String(value ?? "").trim().slice(0, 80))
      .filter((value: string) => value.length > 0)
      .slice(0, 100);
    if (ids.length === 0) return json({ ok: true, orders: {} });
    const rows = await getSql().query(
      `SELECT DISTINCT ON (external_order_id)
         external_order_id, risk_level, status, call_status, external_status, advance_trx_id,
         courier_summary->'successRatio' AS ratio, courier_summary->'totalOrders' AS total
       FROM leads
       WHERE store_id = $1 AND external_order_id = ANY($2::text[])
       ORDER BY external_order_id, updated_at DESC`,
      [store.id, ids],
    );
    const orders: Record<string, unknown> = {};
    for (const row of (Array.isArray(rows) ? rows : []) as Record<string, unknown>[]) {
      orders[String(row.external_order_id)] = {
        riskLevel: row.risk_level,
        status: row.status,
        callStatus: row.call_status,
        externalStatus: row.external_status ?? null,
        advanceTrxId: row.advance_trx_id ?? null,
        successRatio: typeof row.ratio === "number" ? row.ratio : null,
        totalOrders: typeof row.total === "number" ? row.total : 0,
      };
    }
    return json({ ok: true, orders });
  } catch (error) {
    return toErrorResponse(error);
  }
}
