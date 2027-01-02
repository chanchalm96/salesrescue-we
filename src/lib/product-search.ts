import { getSql } from "@/lib/db";
import { imageUrl } from "@/lib/landing/content";

/** One product shown in the "product" box of an order form, from the website or from the panel. */
export type PickProduct = {
  id: string;
  name: string;
  price: number;
  /** Full photo URL (https on websites, a /api path for panel photos), "" = none. */
  image: string;
  inStock: boolean;
  /** "woo" and "shopify" come with real product IDs, so a website order can be made from them. */
  source: "woo" | "shopify" | "panel";
  options: { label: string; variantId: string }[];
};

/** Lower-case words of 2+ letters, without punctuation. */
export function searchWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 2);
}

/** How well a product name fits what was typed: exact name first, then the phrase in order, then all words, then parts of words. */
export function matchScore(name: string, typed: string[]): number {
  const have = searchWords(name);
  const exact = typed.join(" ");
  if (have.join(" ") === exact) return 1000;
  const joined = ` ${have.join(" ")} `;
  let total = 0;
  if (joined.includes(` ${exact} `)) total += 500;
  // Still typing the last word: "visor glas" should put "Visor Glass ..." on top.
  else if (joined.includes(` ${exact}`)) total += 200;
  if (typed.every((w) => have.includes(w))) total += 100;
  for (const w of typed) {
    if (have.includes(w)) total += 3;
    else if (have.some((h) => h.startsWith(w) || (w.startsWith(h) && h.length >= 3))) total += 2;
    else if (have.some((h) => h.includes(w) || (w.length >= 4 && h.includes(w.slice(0, -1))))) total += 1;
  }
  return total;
}

/** Best matches first, at most `limit`; with nothing typed that matches, nothing. */
export function rankProducts<T extends { name: string; aliases?: string }>(items: T[], q: string, limit = 8, keepUnmatched = 0): T[] {
  const typed = [...new Set(searchWords(q))];
  if (!typed.length) return [];
  return items
    .map((item, i) => ({ item, s: Math.max(matchScore(item.name, typed), item.aliases ? matchScore(item.aliases, typed) - 1 : 0), i }))
    .filter((r) => r.s > 0 || r.i < keepUnmatched)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, limit)
    .map(({ item }) => item);
}

/**
 * Products the shop keeps in the panel: its stock list (with price and photo when set) and the
 * products on its landing pages. A landing product linked to a stock item fills in that item's
 * missing price or photo instead of showing twice.
 */
export async function searchPanelProducts(storeId: string, q: string): Promise<PickProduct[]> {
  const sql = getSql();
  const [stock, pages] = await Promise.all([
    sql.query(
      `SELECT p.id, p.name, COALESCE(p.aliases, '') AS aliases, COALESCE(p.price, 0)::float AS price, COALESCE(p.image, '') AS image,
              COALESCE((SELECT sum(qty) FROM stock_entries e WHERE e.product_id = p.id), 0)::int AS stock_in
         FROM products p WHERE p.store_id = $1`,
      [storeId],
    ) as unknown as Promise<{ id: string; name: string; aliases: string; price: number; image: string; stock_in: number }[]>,
    sql.query(`SELECT content->'products' AS products FROM landing_pages WHERE store_id = $1 ORDER BY updated_at DESC LIMIT 60`, [storeId]) as unknown as Promise<
      { products: unknown }[]
    >,
  ]);
  type Row = { id: string; name: string; aliases: string; price: number; image: string; options: string[] };
  const byStock = new Map<string, Row>();
  for (const s of stock) byStock.set(s.id, { id: `p-${s.id}`, name: s.name, aliases: s.aliases, price: Number(s.price) || 0, image: s.image, options: [] });
  const rows: Row[] = [...byStock.values()];
  const seen = new Set(rows.map((r) => r.name.toLowerCase()));
  for (const page of pages) {
    const list = Array.isArray(page.products) ? page.products : [];
    for (const raw of list.slice(0, 20)) {
      if (!raw || typeof raw !== "object") continue;
      const p = raw as Record<string, unknown>;
      const name = typeof p.name === "string" ? p.name.trim().slice(0, 120) : "";
      if (!name) continue;
      const price = Number(p.price) || 0;
      const image = typeof p.image === "string" ? p.image : "";
      const options = Array.isArray(p.options) ? p.options.filter((o): o is string => typeof o === "string").slice(0, 12) : [];
      const linked = typeof p.stockProductId === "string" ? byStock.get(p.stockProductId) : undefined;
      if (linked) {
        if (!linked.price && price) linked.price = price;
        if (!linked.image && image) linked.image = image;
        if (!linked.options.length) linked.options = options;
        continue;
      }
      if (seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      rows.push({ id: `l-${typeof p.id === "string" ? p.id.slice(0, 40) : rows.length}`, name, aliases: "", price, image, options });
    }
  }
  return rankProducts(rows, q).map((r) => ({
    id: r.id,
    name: r.name,
    price: r.price,
    image: r.image ? imageUrl(r.image) : "",
    inStock: true,
    source: "panel" as const,
    options: r.options.map((o) => ({ label: o, variantId: "" })),
  }));
}
