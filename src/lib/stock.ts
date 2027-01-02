import "server-only";

import { getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";

export const MAX_PRODUCTS = 300;

export type StockItem = {
  id: string;
  name: string;
  aliases: string;
  /** How it is counted: পিস, কেজি, লিটার... */
  unit: string;
  lowAlert: number;
  /** Selling price (0 = not set) and photo (a landing image id, "" = none), for picking it in orders. */
  price: number;
  image: string;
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
      const unitLast = part.match(/^(.+?)\s*([0-9০-৯]{1,3})\s*(?:টা|টি|পিস|ta|ti|pcs?|piece|কেজি|kg|লিটার|ltr|গজ|সেট|জোড়া|প্যাক|বক্স)$/iu);
      if (unitLast) return { name: unitLast[1].trim(), qty: Math.max(1, Math.min(999, toInt(unitLast[2]))) };
      const unitFirst = part.match(/^([0-9০-৯]{1,3})\s*(?:টা|টি|পিস|ta|ti|pcs?|piece|কেজি|kg|লিটার|ltr|গজ|সেট|জোড়া|প্যাক|বক্স)?\s+(.+)$/iu);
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
  const shopUnit = await getDefaultUnit(storeId);
  const products = (await sql.query(
    `SELECT p.id, p.name, p.aliases, p.unit, p.low_alert, p.created_at, COALESCE(p.price, 0)::float AS price, COALESCE(p.image, '') AS image,
            COALESCE((SELECT sum(qty) FROM stock_entries e WHERE e.product_id = p.id), 0)::int AS stock_in
       FROM products p WHERE p.store_id = $1 ORDER BY lower(p.name)`,
    [storeId],
  )) as { id: string; name: string; aliases: string | null; unit: string | null; low_alert: number; created_at: string; price: number; image: string; stock_in: number }[];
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
      unit: p.unit || shopUnit,
      price: Number(p.price) || 0,
      image: p.image || "",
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

export const DEFAULT_UNIT = "পিস";

function unitText(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, 20) : "";
}

/** The unit the shop counts most products in. পিস until the shop picks another. */
export async function getDefaultUnit(storeId: string): Promise<string> {
  const rows = (await getSql().query(`SELECT stock_unit FROM stores WHERE id = $1`, [storeId])) as { stock_unit: string | null }[];
  return rows[0]?.stock_unit || DEFAULT_UNIT;
}

export async function setDefaultUnit(storeId: string, value: unknown): Promise<void> {
  const text = unitText(value);
  if (!text) throw new HttpError(400, "একক লিখুন।");
  await getSql().query(`UPDATE stores SET stock_unit = $2 WHERE id = $1`, [storeId, text === DEFAULT_UNIT ? null : text]);
}

/** A product's own unit; empty or the same as the shop's default is stored as null (follows the default). */
async function cleanUnit(storeId: string, value: unknown): Promise<string | null> {
  const text = unitText(value);
  if (!text) return null;
  return text === (await getDefaultUnit(storeId)) ? null : text;
}

function cleanQty(value: unknown, min: number): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n < min || n > 100000) throw new HttpError(400, "সংখ্যাটা ঠিক করে লিখুন।");
  return n;
}

/** A price typed by the shop: 0 to 10 lakh taka, "" = not set. */
function cleanPrice(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return null;
  const n = Number(String(value).replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[,\s৳]/g, ""));
  if (!Number.isFinite(n) || n < 0 || n > 1_000_000) throw new HttpError(400, "দামটা ঠিক করে লিখুন।");
  return Math.round(n * 100) / 100;
}

/** A photo id from the landing photo store ("" removes it). */
function cleanImage(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const id = value.trim();
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(400, "ছবিটা আবার দিন।");
  return id;
}

export async function createProduct(
  storeId: string,
  input: { name: unknown; aliases?: unknown; unit?: unknown; stock?: unknown; lowAlert?: unknown; price?: unknown; image?: unknown },
): Promise<void> {
  const sql = getSql();
  const name = cleanName(input.name);
  const count = (await sql.query(`SELECT count(*)::int AS n FROM products WHERE store_id = $1`, [storeId])) as { n: number }[];
  if ((count[0]?.n ?? 0) >= MAX_PRODUCTS) throw new HttpError(400, "সর্বোচ্চ ৩০০টা পণ্য রাখা যায়।");
  const dup = (await sql.query(`SELECT 1 FROM products WHERE store_id = $1 AND lower(name) = lower($2)`, [storeId, name])) as unknown[];
  if (dup.length) throw new HttpError(400, "এই নামে পণ্য আগেই আছে।");
  const stock = input.stock === undefined || input.stock === "" ? 0 : cleanQty(input.stock, 0);
  const lowAlert = input.lowAlert === undefined || input.lowAlert === "" ? 3 : cleanQty(input.lowAlert, 0);
  const rows = (await sql.query(
    `INSERT INTO products (store_id, name, aliases, unit, low_alert, price, image) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [storeId, name, cleanAliases(input.aliases), await cleanUnit(storeId, input.unit), lowAlert, cleanPrice(input.price), cleanImage(input.image)],
  )) as { id: string }[];
  if (stock > 0) {
    await sql.query(`INSERT INTO stock_entries (store_id, product_id, qty, note) VALUES ($1, $2, $3, 'শুরুর স্টক')`, [storeId, rows[0].id, stock]);
  }
}

export async function updateProduct(
  storeId: string,
  id: string,
  input: { name?: unknown; aliases?: unknown; unit?: unknown; lowAlert?: unknown; add?: unknown; note?: unknown; price?: unknown; image?: unknown },
): Promise<void> {
  const sql = getSql();
  const found = (await sql.query(`SELECT id FROM products WHERE id = $1 AND store_id = $2`, [id, storeId])) as unknown[];
  if (!found.length) throw new HttpError(404, "পণ্যটা পাওয়া যায়নি।");
  if (input.price !== undefined) {
    await sql.query(`UPDATE products SET price = $3, updated_at = now() WHERE id = $1 AND store_id = $2`, [id, storeId, cleanPrice(input.price)]);
  }
  if (input.image !== undefined) {
    await sql.query(`UPDATE products SET image = $3, updated_at = now() WHERE id = $1 AND store_id = $2`, [id, storeId, cleanImage(input.image)]);
  }
  if (input.unit !== undefined) {
    await sql.query(`UPDATE products SET unit = $3, updated_at = now() WHERE id = $1 AND store_id = $2`, [id, storeId, await cleanUnit(storeId, input.unit)]);
  }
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

/**
 * A landing page product linked to a stock product: make sure orders under the page's product
 * name are counted for it, by adding that name to the stock product's other names if needed.
 */
export async function rememberLinkedName(storeId: string, productId: string, pageName: string): Promise<void> {
  const name = pageName.trim().replace(/\s+/g, " ").slice(0, 80);
  if (name.length < 2) return;
  const sql = getSql();
  const rows = (await sql.query(`SELECT id, name, aliases FROM products WHERE id = $1 AND store_id = $2`, [productId, storeId])) as {
    id: string;
    name: string;
    aliases: string | null;
  }[];
  const p = rows[0];
  if (!p || keysOf(p.name, p.aliases).includes(key(name))) return;
  const aliases = [p.aliases?.trim(), name].filter(Boolean).join(", ");
  if (aliases.length > 300) return;
  await sql.query(`UPDATE products SET aliases = $3, updated_at = now() WHERE id = $1 AND store_id = $2`, [p.id, storeId, aliases]);
}

export async function deleteProduct(storeId: string, id: string): Promise<void> {
  await getSql().query(`DELETE FROM products WHERE id = $1 AND store_id = $2`, [id, storeId]);
}
