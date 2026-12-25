import "server-only";

import { getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";

export const MAX_PRODUCTS = 300;

export type StockItem = {
  id: string;
  name: string;
  aliases: string;
  lowAlert: number;
  /** All stock added since the product was created. */
  stockIn: number;
  /** Units in parcels booked since the product was created (returns put back). */
  sold: number;
  returned: number;
  available: number;
  low: boolean;
  createdAt: string;
};

/** Lowercase, no spaces or hyphens: "Three-Piece" and "three piece" match. */
function key(text: string): string {
  return text.toLowerCase().normalize("NFC").replace(/[\s\-_.]+/g, "");
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
function toInt(text: string): number {
  return Number(text.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))) || 0;
}

/** "saree × 2, orna × 1" → [{saree, 2}, {orna, 1}]; "Red saree" → [{Red saree, 1}]. */
export function orderItems(summary: string | null): { name: string; qty: number }[] {
  if (!summary) return [];
  return summary
    .split(/\s*(?:,|\+|;|\n)\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const withQty = part.match(/^(.+?)\s*[×xX*]\s*([0-9০-৯]{1,3})$/u);
      if (withQty) return { name: withQty[1].trim(), qty: Math.max(1, Math.min(999, toInt(withQty[2]))) };
      const unitLast = part.match(/^(.+?)\s*([0-9০-৯]{1,3})\s*(?:টা|টি|পিস|ta|ti|pcs?|piece)$/iu);
      if (unitLast) return { name: unitLast[1].trim(), qty: Math.max(1, Math.min(999, toInt(unitLast[2]))) };
      const unitFirst = part.match(/^([0-9০-৯]{1,3})\s*(?:টা|টি|পিস|ta|ti|pcs?|piece)?\s+(.+)$/iu);
      if (unitFirst) return { name: unitFirst[2].trim(), qty: Math.max(1, Math.min(999, toInt(unitFirst[1]))) };
      return { name: part, qty: 1 };
    });
}

type ProductKeys = { id: string; keys: string[] };

/** The product an order line is for: an exact name or other name first, else the longest one inside it. */
export function matchProduct(item: string, products: ProductKeys[]): string | null {
  const k = key(item);
  if (k.length < 2) return null;
  for (const p of products) if (p.keys.includes(k)) return p.id;
  let best: { id: string; len: number } | null = null;
  for (const p of products) {
    for (const name of p.keys) {
      if (name.length < 3) continue;
      if ((k.includes(name) || (k.length >= 4 && name.includes(k))) && (!best || name.length > best.len)) best = { id: p.id, len: name.length };
    }
  }
  return best?.id ?? null;
}

function keysOf(name: string, aliases: string | null): string[] {
  return [name, ...(aliases ?? "").split(/[,،;]/)].map((v) => key(v.trim())).filter((v) => v.length >= 2);
}

export async function listStock(storeId: string): Promise<StockItem[]> {
  const sql = getSql();
  const products = (await sql.query(
    `SELECT p.id, p.name, p.aliases, p.low_alert, p.created_at,
            COALESCE((SELECT sum(qty) FROM stock_entries e WHERE e.product_id = p.id), 0)::int AS stock_in
       FROM products p WHERE p.store_id = $1 ORDER BY lower(p.name)`,
    [storeId],
  )) as { id: string; name: string; aliases: string | null; low_alert: number; created_at: string; stock_in: number }[];
  if (!products.length) return [];
  const since = products.reduce((min, p) => (p.created_at < min ? p.created_at : min), products[0].created_at);
  const leads = (await sql.query(
    `SELECT product_summary, courier_status, return_state, COALESCE(courier_booked_at, courier_status_at) AS booked_at
       FROM leads
      WHERE store_id = $1 AND product_summary IS NOT NULL AND source IS DISTINCT FROM 'test'
        AND (courier_consignment_id IS NOT NULL OR courier_status = 'sent_elsewhere')
        AND COALESCE(courier_booked_at, courier_status_at) >= $2
      ORDER BY COALESCE(courier_booked_at, courier_status_at) DESC LIMIT 20000`,
    [storeId, since],
  )) as { product_summary: string; courier_status: string | null; return_state: string | null; booked_at: string }[];

  const index: ProductKeys[] = products.map((p) => ({ id: p.id, keys: keysOf(p.name, p.aliases) }));
  const created = new Map(products.map((p) => [p.id, new Date(p.created_at).getTime()]));
  const sold = new Map<string, number>();
  const returned = new Map<string, number>();
  for (const lead of leads) {
    const at = new Date(lead.booked_at).getTime();
    for (const item of orderItems(lead.product_summary)) {
      const id = matchProduct(item.name, index);
      if (!id || at < (created.get(id) ?? 0)) continue;
      // A returned parcel goes back into stock, unless the shop marked it lost or damaged.
      const target = lead.courier_status === "cancelled" && lead.return_state !== "lost" ? returned : sold;
      target.set(id, (target.get(id) ?? 0) + item.qty);
    }
  }
  return products.map((p) => {
    const out = sold.get(p.id) ?? 0;
    const available = p.stock_in - out;
    return {
      id: p.id,
      name: p.name,
      aliases: p.aliases ?? "",
      lowAlert: p.low_alert,
      stockIn: p.stock_in,
      sold: out,
      returned: returned.get(p.id) ?? 0,
      available,
      low: available <= p.low_alert,
      createdAt: p.created_at,
    };
  });
}

function cleanName(value: unknown): string {
  const name = typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, 80) : "";
  if (name.length < 2) throw new HttpError(400, "পণ্যের নাম লিখুন।");
  return name;
}

function cleanAliases(value: unknown): string | null {
  const text = typeof value === "string" ? value.trim().slice(0, 300) : "";
  return text || null;
}

function cleanQty(value: unknown, min: number): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n < min || n > 100000) throw new HttpError(400, "সংখ্যাটা ঠিক করে লিখুন।");
  return n;
}

export async function createProduct(storeId: string, input: { name: unknown; aliases?: unknown; stock?: unknown; lowAlert?: unknown }): Promise<void> {
  const sql = getSql();
  const name = cleanName(input.name);
  const count = (await sql.query(`SELECT count(*)::int AS n FROM products WHERE store_id = $1`, [storeId])) as { n: number }[];
  if ((count[0]?.n ?? 0) >= MAX_PRODUCTS) throw new HttpError(400, "সর্বোচ্চ ৩০০টা পণ্য রাখা যায়।");
  const dup = (await sql.query(`SELECT 1 FROM products WHERE store_id = $1 AND lower(name) = lower($2)`, [storeId, name])) as unknown[];
  if (dup.length) throw new HttpError(400, "এই নামে পণ্য আগেই আছে।");
  const stock = input.stock === undefined || input.stock === "" ? 0 : cleanQty(input.stock, 0);
  const lowAlert = input.lowAlert === undefined || input.lowAlert === "" ? 3 : cleanQty(input.lowAlert, 0);
  const rows = (await sql.query(
    `INSERT INTO products (store_id, name, aliases, low_alert) VALUES ($1, $2, $3, $4) RETURNING id`,
    [storeId, name, cleanAliases(input.aliases), lowAlert],
  )) as { id: string }[];
  if (stock > 0) {
    await sql.query(`INSERT INTO stock_entries (store_id, product_id, qty, note) VALUES ($1, $2, $3, 'শুরুর স্টক')`, [storeId, rows[0].id, stock]);
  }
}

export async function updateProduct(
  storeId: string,
  id: string,
  input: { name?: unknown; aliases?: unknown; lowAlert?: unknown; add?: unknown; note?: unknown },
): Promise<void> {
  const sql = getSql();
  const found = (await sql.query(`SELECT id FROM products WHERE id = $1 AND store_id = $2`, [id, storeId])) as unknown[];
  if (!found.length) throw new HttpError(404, "পণ্যটা পাওয়া যায়নি।");
  if (input.name !== undefined || input.aliases !== undefined || input.lowAlert !== undefined) {
    await sql.query(
      `UPDATE products SET name = COALESCE($3, name), aliases = CASE WHEN $4::boolean THEN $5 ELSE aliases END,
              low_alert = COALESCE($6, low_alert), updated_at = now()
        WHERE id = $1 AND store_id = $2`,
      [
        id,
        storeId,
        input.name === undefined ? null : cleanName(input.name),
        input.aliases !== undefined,
        cleanAliases(input.aliases),
        input.lowAlert === undefined ? null : cleanQty(input.lowAlert, 0),
      ],
    );
  }
  if (input.add !== undefined) {
    const qty = cleanQty(input.add, -100000);
    if (qty === 0) throw new HttpError(400, "সংখ্যাটা ঠিক করে লিখুন।");
    const note = typeof input.note === "string" ? input.note.trim().slice(0, 120) || null : null;
    await sql.query(`INSERT INTO stock_entries (store_id, product_id, qty, note) VALUES ($1, $2, $3, $4)`, [storeId, id, qty, note]);
  }
}

export async function deleteProduct(storeId: string, id: string): Promise<void> {
  await getSql().query(`DELETE FROM products WHERE id = $1 AND store_id = $2`, [id, storeId]);
}
