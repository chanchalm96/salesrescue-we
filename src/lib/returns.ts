import "server-only";

import { getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";

/** Parcels the courier returned, and whether the shop has them back in hand. */
export type ReturnItem = {
  id: string;
  customer: string | null;
  phone: string | null;
  product: string | null;
  code: string | null;
  courier: string | null;
  returnedAt: string | null;
  state: "received" | "lost" | null;
  /** Not marked received for a week after the courier said it was returned. */
  late: boolean;
};

export async function listReturns(storeId: string): Promise<{ items: ReturnItem[]; waiting: number; late: number }> {
  const rows = (await getSql().query(
    `SELECT id, customer_name, phone_normalized, product_summary, courier_consignment_id, courier_provider, courier_status_at, return_state,
            (return_state IS NULL AND courier_status_at < now() - interval '7 days') AS late
       FROM leads
      WHERE store_id = $1 AND courier_status = 'cancelled' AND courier_consignment_id IS NOT NULL AND source IS DISTINCT FROM 'test'
        AND courier_status_at > now() - interval '90 days'
      ORDER BY (return_state IS NULL) DESC, courier_status_at DESC LIMIT 200`,
    [storeId],
  )) as Record<string, unknown>[];
  const items = rows.map((r) => ({
    id: String(r.id),
    customer: (r.customer_name as string | null) ?? null,
    phone: (r.phone_normalized as string | null) ?? null,
    product: (r.product_summary as string | null) ?? null,
    code: (r.courier_consignment_id as string | null) ?? null,
    courier: (r.courier_provider as string | null) ?? null,
    returnedAt: r.courier_status_at ? new Date(String(r.courier_status_at)).toISOString() : null,
    state: r.return_state === "received" || r.return_state === "lost" ? (r.return_state as "received" | "lost") : null,
    late: r.late === true,
  }));
  return { items, waiting: items.filter((i) => !i.state).length, late: items.filter((i) => i.late).length };
}

export async function setReturnState(storeId: string, id: string, state: "received" | "lost" | null): Promise<void> {
  const rows = (await getSql().query(
    `UPDATE leads SET return_state = $3, return_state_at = CASE WHEN $3::text IS NULL THEN NULL ELSE now() END
      WHERE store_id = $1 AND id = $2 AND courier_status = 'cancelled' RETURNING id`,
    [storeId, id, state],
  )) as unknown[];
  if (!rows.length) throw new HttpError(404, "ফেরত পার্সেলটি পাওয়া যায়নি।");
}
