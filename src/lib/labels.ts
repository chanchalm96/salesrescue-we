import "server-only";

import { getSql } from "@/lib/db";

export type LabelLead = {
  id: string;
  customerName: string | null;
  phone: string | null;
  address: string | null;
  district: string | null;
  product: string | null;
  cod: number;
  consignmentId: string | null;
  trackingCode: string | null;
  note: string | null;
  createdAt: string;
  /** For the invoice: the order lines (when known), delivery charge, total and advance paid. */
  items: { name: string; qty: number; price: number }[];
  shipping: number;
  total: number;
  advance: number;
};

function invoiceItems(value: unknown): { name: string; qty: number; price: number }[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, 30)
    .map((raw) => {
      const row = (raw ?? {}) as Record<string, unknown>;
      return { name: String(row.name ?? "").slice(0, 120), qty: Math.max(1, Math.round(Number(row.qty) || 1)), price: Math.max(0, Math.round(Number(row.price) || 0)) };
    })
    .filter((i) => i.name);
}

const MAX_LABELS = 200;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Parcels whose label hasn't been printed yet (booked, not cancelled or returned). */
const UNPRINTED_SQL = `courier_consignment_id IS NOT NULL AND label_printed_at IS NULL
  AND COALESCE(courier_status, '') NOT IN ('cancelled', 'delivered', 'partial_delivered')`;

export function parseLabelIds(raw: string | null | undefined): string[] {
  return [...new Set(String(raw ?? "").split(",").map((part) => part.trim()).filter((part) => UUID.test(part)))].slice(0, MAX_LABELS);
}

export async function unprintedLabelCount(storeId: string): Promise<number> {
  const rows = (await getSql().query(`SELECT COUNT(*)::int AS n FROM leads WHERE store_id = $1 AND ${UNPRINTED_SQL}`, [storeId])) as { n: number }[];
  return rows[0]?.n ?? 0;
}

/** The leads to print: the ids given, or every unprinted booked parcel. */
export async function labelLeads(storeId: string, ids: string[]): Promise<LabelLead[]> {
  const where = ids.length ? `id = ANY($2::uuid[])` : UNPRINTED_SQL;
  const params: unknown[] = ids.length ? [storeId, ids] : [storeId];
  const rows = (await getSql().query(
    `SELECT id, customer_name, COALESCE(phone_normalized, phone_raw) AS phone, address, district, product_summary,
            COALESCE(courier_cod, cart_value, 0)::int AS cod, courier_consignment_id, courier_tracking_code, call_note, created_at,
            cart_items, COALESCE(shipping_cost, 0)::int AS shipping, COALESCE(cart_value, 0)::int AS total,
            CASE WHEN advance_trx_id IS NOT NULL THEN COALESCE(advance_required, 0) ELSE 0 END::int AS advance
       FROM leads WHERE store_id = $1 AND ${where}
      ORDER BY created_at ASC LIMIT ${MAX_LABELS}`,
    params,
  )) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: String(row.id),
    customerName: row.customer_name ? String(row.customer_name) : null,
    phone: row.phone ? String(row.phone) : null,
    address: row.address ? String(row.address) : null,
    district: row.district ? String(row.district) : null,
    product: row.product_summary ? String(row.product_summary) : null,
    cod: Number(row.cod ?? 0),
    consignmentId: row.courier_consignment_id ? String(row.courier_consignment_id) : null,
    trackingCode: row.courier_tracking_code ? String(row.courier_tracking_code) : null,
    note: row.call_note ? String(row.call_note) : null,
    createdAt: new Date(String(row.created_at)).toISOString(),
    items: invoiceItems(row.cart_items),
    shipping: Number(row.shipping ?? 0),
    total: Number(row.total ?? 0),
    advance: Number(row.advance ?? 0),
  }));
}

export async function markLabelsPrinted(storeId: string, ids: string[]): Promise<number> {
  if (!ids.length) return 0;
  const rows = (await getSql().query(
    `UPDATE leads SET label_printed_at = now() WHERE store_id = $1 AND id = ANY($2::uuid[]) RETURNING id`,
    [storeId, ids],
  )) as unknown[];
  return rows.length;
}
