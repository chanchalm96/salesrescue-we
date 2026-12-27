import "server-only";

import { getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";

/**
 * Checks a courier's payment file (CSV or Excel from the courier panel) against the shop's parcels.
 * Each row is matched by consignment ID or tracking code; the collected amount and charge are read
 * from columns whose header looks like it (cod/collected/amount, charge/fee).
 */
export type PayoutMatch = {
  leadId: string;
  code: string;
  customer: string | null;
  status: string | null;
  expected: number;
  collected: number | null;
  charge: number | null;
  net: number | null;
  diff: number | null;
  settled: boolean;
};

export type PayoutCheck = {
  rows: number;
  matched: PayoutMatch[];
  unknown: string[];
  columns: { collected: string | null; charge: string | null };
  fileNet: number;
  expected: number;
  shortCount: number;
};

const money = (v: string | undefined): number | null => {
  if (!v) return null;
  const n = Number(v.replace(/[৳,\s]|tk|bdt/gi, "").replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))));
  return Number.isFinite(n) ? Math.round(n) : null;
};

function pickColumn(header: string[], patterns: RegExp[], avoid: RegExp[] = []): number {
  for (const re of patterns) {
    const i = header.findIndex((h) => re.test(h) && !avoid.some((a) => a.test(h)));
    if (i >= 0) return i;
  }
  return -1;
}

export async function checkPayoutFile(storeId: string, table: string[][]): Promise<PayoutCheck> {
  if (table.length < 2) throw new HttpError(400, "ফাইলে কোনো সারি পাওয়া যায়নি। কুরিয়ারের প্যানেল থেকে পেমেন্টের ফাইলটা নামিয়ে দিন।");
  const leads = (await getSql().query(
    `SELECT l.id, l.courier_consignment_id, l.courier_tracking_code, l.customer_name, l.courier_status, l.cod_settlement_id,
            (CASE WHEN l.courier_status IN ('delivered','partial_delivered') THEN COALESCE(l.courier_collected, l.courier_cod, 0) ELSE 0 END
              - COALESCE(l.courier_charge, CASE WHEN l.is_dhaka THEN s.charge_dhaka ELSE s.charge_outside END))::int AS expected
       FROM leads l JOIN stores s ON s.id = l.store_id
      WHERE l.store_id = $1 AND l.courier_consignment_id IS NOT NULL AND l.created_at > now() - interval '240 days'`,
    [storeId],
  )) as Record<string, unknown>[];
  const byCode = new Map<string, Record<string, unknown>>();
  for (const l of leads) {
    for (const k of [l.courier_consignment_id, l.courier_tracking_code]) if (k) byCode.set(String(k).trim().toLowerCase(), l);
  }
  // The header is the first row that has a word in it and isn't a parcel row.
  // The header is the last row with several words in it before the first parcel row (files often start with a title).
  const firstParcel = table.findIndex((r) => r.some((c) => byCode.has(c.trim().toLowerCase())));
  let headerAt = 0;
  for (let i = (firstParcel < 0 ? Math.min(table.length, 10) : firstParcel) - 1; i >= 0; i--) {
    if (table[i].filter((c) => /[a-z\u0980-\u09ff]{2}/i.test(c) && !/^\d+([.,]\d+)?$/.test(c)).length >= 2) {
      headerAt = i;
      break;
    }
  }
  const header = table[headerAt].map((h) => h.toLowerCase());
  const colCollected = pickColumn(header, [/collect/, /cod/, /cash/, /আদায়|কালেক্ট/, /amount/, /টাকা/], [/charge|fee|return|chg|invoice amount/]);
  // Headers come as "Delivery Charge" in files and "delivery_charge" from the courier's API.
  const colCharge = pickColumn(header, [/delivery[\s_]*(charge|fee)/, /charge/, /fee/, /চার্জ/], [/cod[\s_]*(charge|fee)/]);
  const colCodFee = pickColumn(header, [/cod[\s_]*(charge|fee)/]);

  const matched: PayoutMatch[] = [];
  const seen = new Set<string>();
  const unknown: string[] = [];
  let rows = 0;
  for (const r of table.slice(headerAt + 1)) {
    rows++;
    const hit = r.map((c) => byCode.get(c.trim().toLowerCase())).find(Boolean);
    if (!hit) {
      const codeLike = r.find((c) => /^[A-Z0-9-]{6,}$/i.test(c) && /\d{4}/.test(c));
      if (codeLike && unknown.length < 50) unknown.push(codeLike);
      continue;
    }
    const id = String(hit.id);
    if (seen.has(id)) continue;
    seen.add(id);
    const collected = colCollected >= 0 ? money(r[colCollected]) : null;
    const baseCharge = colCharge >= 0 ? money(r[colCharge]) : null;
    const codFee = colCodFee >= 0 && colCodFee !== colCharge ? money(r[colCodFee]) ?? 0 : 0;
    const charge = baseCharge === null ? null : baseCharge + codFee;
    const net = collected === null ? null : collected - (charge ?? 0);
    const expected = Number(hit.expected ?? 0);
    matched.push({
      leadId: id,
      code: String(hit.courier_consignment_id),
      customer: (hit.customer_name as string | null) ?? null,
      status: (hit.courier_status as string | null) ?? null,
      expected,
      collected,
      charge,
      net,
      diff: net === null ? null : net - expected,
      settled: Boolean(hit.cod_settlement_id),
    });
  }
  if (!matched.length) {
    throw new HttpError(400, "ফাইলের কোনো পার্সেল আপনার অর্ডারের সাথে মেলেনি। ফাইলে কনসাইনমেন্ট আইডি বা ট্র্যাকিং কোডের কলাম আছে কিনা দেখুন।");
  }
  const fileNet = matched.reduce((n, m) => n + (m.net ?? m.expected), 0);
  return {
    rows,
    matched,
    unknown,
    columns: { collected: colCollected >= 0 ? table[headerAt][colCollected] : null, charge: colCharge >= 0 ? table[headerAt][colCharge] : null },
    fileNet,
    expected: matched.reduce((n, m) => n + m.expected, 0),
    shortCount: matched.filter((m) => m.diff !== null && m.diff < -5).length,
  };
}

/**
 * Marks the file's open parcels as paid in one payout: the courier's own numbers replace our
 * estimates, and the payout amount is what the file says.
 */
export async function settleFromFile(storeId: string, check: PayoutCheck, note: string): Promise<{ parcels: number; received: number }> {
  const open = check.matched.filter((m) => !m.settled);
  if (!open.length) throw new HttpError(400, "এই ফাইলের সব পার্সেল আগেই টাকা পেয়েছি হিসেবে চিহ্ন দেওয়া আছে।");
  const sql = getSql();
  for (const m of open) {
    if (m.collected !== null || m.charge !== null) {
      await sql.query(
        `UPDATE leads SET courier_collected = COALESCE($3, courier_collected), courier_charge = COALESCE($4, courier_charge) WHERE store_id = $1 AND id = $2`,
        [storeId, m.leadId, m.status === "delivered" || m.status === "partial_delivered" ? m.collected : null, m.charge],
      );
    }
  }
  const received = open.reduce((n, m) => n + (m.net ?? m.expected), 0);
  const expected = open.reduce((n, m) => n + m.expected, 0);
  const rows = (await sql.query(
    `WITH ins AS (
       INSERT INTO cod_settlements (store_id, expected, received, parcels, note) VALUES ($1, $2, $3, $4, NULLIF($5, ''))
       RETURNING id
     )
     UPDATE leads SET cod_settlement_id = (SELECT id FROM ins)
      WHERE store_id = $1 AND id = ANY($6::uuid[]) AND cod_settlement_id IS NULL RETURNING id`,
    [storeId, expected, received, open.length, note, open.map((m) => m.leadId)],
  )) as unknown[];
  return { parcels: rows.length, received };
}
