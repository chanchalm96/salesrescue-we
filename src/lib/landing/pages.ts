import "server-only";

import { getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { cleanContent, DESIGN_IDS, slugify, type LandingContent } from "@/lib/landing/content";
import { sampleContent } from "@/lib/landing/samples";
import { listStock, rememberLinkedName } from "@/lib/stock";
import { findStoreById, findStoreBySlug, type StoreRecord } from "@/lib/stores";

export const MAX_PAGES = 30;
const MAX_IMAGES = 300;
const MAX_IMAGE_BYTES = 450_000;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export type LandingPage = {
  id: string;
  storeId: string;
  slug: string;
  design: string;
  designB: string | null;
  content: LandingContent;
  published: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PageStats = { design: string; views: number; orders: number; sales: number }[];

function toPage(row: Record<string, unknown>): LandingPage {
  return {
    id: String(row.id),
    storeId: String(row.store_id),
    slug: String(row.slug),
    design: String(row.design),
    designB: row.design_b ? String(row.design_b) : null,
    content: cleanContent(row.content),
    published: Boolean(row.published),
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listPages(storeId: string): Promise<(LandingPage & { stats: PageStats })[]> {
  const sql = getSql();
  const rows = (await sql.query(`SELECT * FROM landing_pages WHERE store_id = $1 ORDER BY updated_at DESC`, [storeId])) as Record<
    string,
    unknown
  >[];
  if (!rows.length) return [];
  const stats = (await sql.query(
    `SELECT page_id, design, SUM(views)::int AS views, SUM(orders)::int AS orders, SUM(sales)::int AS sales
       FROM landing_stats WHERE page_id = ANY($1::uuid[]) AND day >= CURRENT_DATE - 30
      GROUP BY page_id, design`,
    [rows.map((r) => r.id)],
  )) as { page_id: string; design: string; views: number; orders: number; sales: number }[];
  return rows.map((row) => {
    const page = toPage(row);
    return { ...page, stats: stats.filter((s) => s.page_id === page.id).map(({ design, views, orders, sales }) => ({ design, views, orders, sales })) };
  });
}

export async function getPage(storeId: string, id: string): Promise<LandingPage> {
  if (!UUID.test(id)) throw new HttpError(404, "পেজটি পাওয়া যায়নি।");
  const rows = (await getSql().query(`SELECT * FROM landing_pages WHERE store_id = $1 AND id = $2`, [storeId, id])) as Record<string, unknown>[];
  if (!rows[0]) throw new HttpError(404, "পেজটি পাওয়া যায়নি।");
  return toPage(rows[0]);
}

async function freeSlug(storeId: string, wanted: string, exceptId?: string): Promise<string> {
  const base = slugify(wanted);
  const rows = (await getSql().query(
    `SELECT slug FROM landing_pages WHERE store_id = $1 AND (slug = $2 OR slug LIKE $2 || '-%') AND id IS DISTINCT FROM $3::uuid`,
    [storeId, base, exceptId ?? null],
  )) as { slug: string }[];
  const taken = new Set(rows.map((r) => r.slug));
  if (!taken.has(base)) return base;
  for (let i = 2; i < 500; i += 1) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
  return `${base}-${Date.now().toString(36)}`;
}

export async function createPage(
  store: StoreRecord,
  input: { design: unknown; productName: unknown; price: unknown; oldPrice: unknown },
): Promise<LandingPage> {
  const design = typeof input.design === "string" && DESIGN_IDS.has(input.design) ? input.design : "";
  if (!design) throw new HttpError(400, "একটা ডিজাইন বেছে নিন।");
  const name = typeof input.productName === "string" ? input.productName.trim().slice(0, 120) : "";
  if (!name) throw new HttpError(400, "পণ্যের নাম দিন।");
  const price = Math.round(Number(input.price) || 0);
  if (price <= 0) throw new HttpError(400, "পণ্যের দাম দিন।");
  const oldPrice = Math.max(0, Math.round(Number(input.oldPrice) || 0));
  const sql = getSql();
  const count = (await sql.query(`SELECT count(*)::int AS n FROM landing_pages WHERE store_id = $1`, [store.id])) as { n: number }[];
  if ((count[0]?.n ?? 0) >= MAX_PAGES) throw new HttpError(400, `সর্বোচ্চ ${MAX_PAGES}টা পেজ রাখা যায়। পুরনো একটা মুছে নতুন বানান।`);
  const content = cleanContent({ ...sampleContent(design, name, price, oldPrice), brand: store.name, phone: store.phone ?? "" });
  const slug = await freeSlug(store.id, name);
  const rows = (await sql.query(
    `INSERT INTO landing_pages (store_id, slug, design, content) VALUES ($1, $2, $3, $4::jsonb) RETURNING *`,
    [store.id, slug, design, JSON.stringify(content)],
  )) as Record<string, unknown>[];
  return toPage(rows[0]);
}

export async function updatePage(
  storeId: string,
  id: string,
  input: { content?: unknown; design?: unknown; designB?: unknown; slug?: unknown; published?: unknown },
): Promise<LandingPage> {
  const page = await getPage(storeId, id);
  const content = input.content === undefined ? page.content : cleanContent(input.content);
  const design = typeof input.design === "string" && DESIGN_IDS.has(input.design) ? input.design : page.design;
  let designB = page.designB;
  if (input.designB !== undefined) {
    designB = typeof input.designB === "string" && DESIGN_IDS.has(input.designB) && input.designB !== design ? input.designB : null;
  }
  if (designB === design) designB = null;
  const slug = typeof input.slug === "string" && input.slug.trim() ? await freeSlug(storeId, input.slug, id) : page.slug;
  const published = typeof input.published === "boolean" ? input.published : page.published;
  if (published && !content.products.some((p) => p.price > 0)) throw new HttpError(400, "অন্তত একটা পণ্যের নাম আর দাম দিন।");
  const rows = (await getSql().query(
    `UPDATE landing_pages SET content = $3::jsonb, design = $4, design_b = $5, slug = $6, published = $7, updated_at = now()
      WHERE store_id = $1 AND id = $2 RETURNING *`,
    [storeId, id, JSON.stringify(content), design, designB, slug, published],
  )) as Record<string, unknown>[];
  // Linked products: orders carry the page's product name, so stock must know that name too.
  for (const p of content.products) {
    if (p.stockProductId) await rememberLinkedName(storeId, p.stockProductId, p.name).catch(() => undefined);
  }
  stockCache.delete(storeId);
  return toPage(rows[0]);
}

export async function copyPage(store: StoreRecord, id: string): Promise<LandingPage> {
  const page = await getPage(store.id, id);
  const count = (await getSql().query(`SELECT count(*)::int AS n FROM landing_pages WHERE store_id = $1`, [store.id])) as { n: number }[];
  if ((count[0]?.n ?? 0) >= MAX_PAGES) throw new HttpError(400, `সর্বোচ্চ ${MAX_PAGES}টা পেজ রাখা যায়।`);
  const slug = await freeSlug(store.id, page.slug);
  const rows = (await getSql().query(
    `INSERT INTO landing_pages (store_id, slug, design, design_b, content) VALUES ($1, $2, $3, $4, $5::jsonb) RETURNING *`,
    [store.id, slug, page.design, page.designB, JSON.stringify(page.content)],
  )) as Record<string, unknown>[];
  return toPage(rows[0]);
}

export async function deletePage(storeId: string, id: string): Promise<void> {
  if (!UUID.test(id)) return;
  await getSql().query(`DELETE FROM landing_pages WHERE store_id = $1 AND id = $2`, [storeId, id]);
}

/** A published page by its link, or (for the shop's own preview) an unpublished one. */
export async function findPublicPage(
  storeSlug: string,
  pageSlug: string,
): Promise<{ store: StoreRecord; page: LandingPage } | null> {
  const store = await findStoreBySlug(storeSlug);
  if (!store) return null;
  const rows = (await getSql().query(`SELECT * FROM landing_pages WHERE store_id = $1 AND slug = $2`, [
    store.id,
    decodeURIComponent(pageSlug).normalize("NFC"),
  ])) as Record<string, unknown>[];
  return rows[0] ? { store, page: toPage(rows[0]) } : null;
}

/** A shop's page on its own domain: by link, or the domain's home page (else the newest published page). */
export async function findDomainPage(
  storeId: string,
  homePageId: string | null,
  pageSlug: string | null,
): Promise<{ store: StoreRecord; page: LandingPage } | null> {
  const store = await findStoreById(storeId);
  if (!store) return null;
  const sql = getSql();
  const rows = (
    pageSlug
      ? await sql.query(`SELECT * FROM landing_pages WHERE store_id = $1 AND slug = $2 AND published`, [storeId, decodeURIComponent(pageSlug).normalize("NFC")])
      : await sql.query(
          `SELECT * FROM landing_pages WHERE store_id = $1 AND published ORDER BY (id = $2) DESC, updated_at DESC LIMIT 1`,
          [storeId, homePageId ?? "00000000-0000-0000-0000-000000000000"],
        )
  ) as Record<string, unknown>[];
  return rows[0] ? { store, page: toPage(rows[0]) } : null;
}

export async function findPageById(pageId: string): Promise<{ store: StoreRecord; page: LandingPage } | null> {
  if (!UUID.test(pageId)) return null;
  const rows = (await getSql().query(`SELECT * FROM landing_pages WHERE id = $1`, [pageId])) as Record<string, unknown>[];
  if (!rows[0]) return null;
  const page = toPage(rows[0]);
  const store = await findStoreById(page.storeId);
  return store ? { store, page } : null;
}

/** Which design this visitor sees. With two designs, the visitor id decides, so a visitor always sees the same one. */
export function designFor(page: LandingPage, visitor: string): string {
  if (!page.designB) return page.design;
  let h = 0;
  for (const ch of visitor) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % 2 === 0 ? page.design : page.designB;
}

export async function recordView(pageId: string, design: string): Promise<void> {
  await getSql().query(
    `INSERT INTO landing_stats (page_id, day, design, views) VALUES ($1, (now() AT TIME ZONE 'Asia/Dhaka')::date, $2, 1)
     ON CONFLICT (page_id, day, design) DO UPDATE SET views = landing_stats.views + 1`,
    [pageId, design],
  );
}

export async function recordOrder(pageId: string, design: string, sales: number): Promise<void> {
  await getSql().query(
    `INSERT INTO landing_stats (page_id, day, design, orders, sales) VALUES ($1, (now() AT TIME ZONE 'Asia/Dhaka')::date, $2, 1, $3)
     ON CONFLICT (page_id, day, design) DO UPDATE SET orders = landing_stats.orders + 1, sales = landing_stats.sales + EXCLUDED.sales`,
    [pageId, design, Math.max(0, Math.round(sales))],
  );
}

// ---------- stock ----------

const stockCache = new Map<string, { at: number; available: Map<string, number> }>();

/** Units left for the products a page links to its stock list (cached for a minute). */
export async function linkedStock(storeId: string, content: LandingContent): Promise<Record<string, number>> {
  if (!content.products.some((p) => p.stockProductId)) return {};
  let cached = stockCache.get(storeId);
  if (!cached || Date.now() - cached.at > 60_000) {
    const items = await listStock(storeId).catch(() => []);
    cached = { at: Date.now(), available: new Map(items.map((i) => [i.id, i.available])) };
    stockCache.set(storeId, cached);
  }
  const out: Record<string, number> = {};
  for (const p of content.products) {
    if (p.stockProductId && cached.available.has(p.stockProductId)) out[p.id] = Math.max(0, cached.available.get(p.stockProductId) ?? 0);
  }
  return out;
}

// ---------- images ----------

export async function saveImage(storeId: string, dataUrl: string): Promise<string> {
  const match = /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match || !IMAGE_TYPES.has(match[1])) throw new HttpError(400, "ছবিটা JPG, PNG বা WebP হতে হবে।");
  const bytes = Buffer.from(match[2], "base64");
  if (!bytes.length) throw new HttpError(400, "ছবিটা খালি।");
  if (bytes.length > MAX_IMAGE_BYTES) throw new HttpError(400, "ছবিটা অনেক বড়। একটু ছোট ছবি দিন।");
  const sql = getSql();
  const count = (await sql.query(`SELECT count(*)::int AS n FROM landing_images WHERE store_id = $1`, [storeId])) as { n: number }[];
  if ((count[0]?.n ?? 0) >= MAX_IMAGES) throw new HttpError(400, "ছবির জায়গা ভরে গেছে। পুরনো পেজ মুছলে জায়গা খালি হবে।");
  const rows = (await sql.query(`INSERT INTO landing_images (store_id, mime, bytes) VALUES ($1, $2, decode($3, 'base64')) RETURNING id`, [
    storeId,
    match[1],
    bytes.toString("base64"),
  ])) as { id: string }[];
  return rows[0].id;
}

export async function readImage(id: string): Promise<{ mime: string; bytes: Buffer } | null> {
  if (!UUID.test(id)) return null;
  const rows = (await getSql().query(`SELECT mime, encode(bytes, 'base64') AS b64 FROM landing_images WHERE id = $1`, [id])) as {
    mime: string;
    b64: string;
  }[];
  const row = rows[0];
  return row ? { mime: row.mime, bytes: Buffer.from(row.b64.replace(/\s+/g, ""), "base64") } : null;
}
