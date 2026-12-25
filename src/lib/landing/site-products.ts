import "server-only";

import { HttpError } from "@/lib/http";
import { saveImage } from "@/lib/landing/pages";
import { getShopifyProduct, searchShopifyProducts } from "@/lib/shopify-orders";
import type { StoreRecord } from "@/lib/stores";
import { pushableSite } from "@/lib/woo-orders";

/**
 * Products from the shop's own website, to put on a landing page.
 *
 * WooCommerce: read from the site's public Store API (`/wp-json/wc/store/v1/products`), which every
 * WooCommerce 6+ shop has without any key, so no plugin update is needed. Only published products
 * show. The order made on the landing page later becomes a real WooCommerce order through the
 * plugin (`requestWooOrder`), with the product IDs saved here.
 */

export type SiteSource = "woo" | "shopify";

export type SiteOption = { label: string; variantId: string };

export type SiteProduct = {
  source: SiteSource;
  id: string;
  name: string;
  price: number;
  oldPrice: number;
  imageUrl: string;
  /** Variations (size, colour) and their own IDs, so the order goes to the right one. */
  options: SiteOption[];
  inStock: boolean;
};

type StoreApiProduct = {
  id?: number;
  name?: string;
  type?: string;
  is_in_stock?: boolean;
  prices?: { price?: string; regular_price?: string; currency_minor_unit?: number; price_range?: { min_amount?: string } | null };
  images?: { src?: string; srcset?: string; thumbnail?: string }[];
  variations?: { id?: number; attributes?: { name?: string; value?: string }[] }[];
};

/** WooCommerce when our plugin is on the site; otherwise Shopify when it is connected. */
export function siteSourceFor(store: Pick<StoreRecord, "pluginVersion" | "pluginSiteUrl" | "shopifyDomain">): SiteSource | null {
  if (store.pluginVersion && pushableSite(store.pluginSiteUrl)) return "woo";
  return store.shopifyDomain ? "shopify" : null;
}

function wooBase(store: StoreRecord): string {
  const site = siteSourceFor(store) ? pushableSite(store.pluginSiteUrl) : null;
  if (!site) throw new HttpError(400, "WooCommerce সাইট যুক্ত নেই। কানেকশন হাব থেকে আমাদের প্লাগইন লাগান।");
  return site;
}

function decodeHtml(text: string): string {
  return text
    .replace(/<[^>]*>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function money(value: string | undefined, minor: number): number {
  const n = Number(value ?? "");
  return Number.isFinite(n) && n > 0 ? Math.round(n / 10 ** minor) : 0;
}

/** A medium-size copy of the photo (about 800px), not the full original. */
function pickImage(img: { src?: string; srcset?: string } | undefined): string {
  if (!img) return "";
  const sizes = (img.srcset ?? "")
    .split(",")
    .map((part) => part.trim().split(/\s+/))
    .map(([url, w]) => ({ url, w: Number((w ?? "").replace(/w$/, "")) || 0 }))
    .filter((s) => s.url && s.w > 0)
    .sort((a, b) => a.w - b.w);
  const fit = sizes.find((s) => s.w >= 700) ?? sizes[sizes.length - 1];
  return fit?.url ?? img.src ?? "";
}

function toSiteProduct(p: StoreApiProduct): SiteProduct | null {
  if (!p.id || !p.name) return null;
  const minor = Math.max(0, Math.min(4, Number(p.prices?.currency_minor_unit ?? 0)));
  const variable = p.type === "variable";
  const price = money(variable ? (p.prices?.price_range?.min_amount ?? p.prices?.price) : p.prices?.price, minor);
  const regular = money(p.prices?.regular_price, minor);
  const options: SiteOption[] = [];
  if (variable) {
    for (const v of (p.variations ?? []).slice(0, 20)) {
      const label = (v.attributes ?? [])
        .map((a) => decodeHtml(String(a.value ?? "")))
        .filter(Boolean)
        .join(" / ")
        .slice(0, 40);
      if (v.id && label && !options.some((o) => o.label === label)) options.push({ label, variantId: String(v.id) });
    }
  }
  return {
    source: "woo",
    id: String(p.id),
    name: decodeHtml(p.name).slice(0, 120),
    price,
    oldPrice: regular > price ? regular : 0,
    imageUrl: pickImage(p.images?.[0]),
    options,
    inStock: p.is_in_stock !== false,
  };
}

async function storeApi(store: StoreRecord, path: string, query: Record<string, string>): Promise<unknown> {
  const base = wooBase(store);
  const qs = new URLSearchParams(query).toString();
  const urls = [`${base}/wp-json/wc/store/v1/${path}?${qs}`, `${base}/?rest_route=/wc/store/v1/${path}&${qs}`];
  for (const url of urls) {
    const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(12_000), cache: "no-store" }).catch(() => null);
    if (!response?.ok) continue;
    const data = await response.json().catch(() => null);
    if (data !== null) return data;
  }
  throw new HttpError(502, "আপনার ওয়েবসাইট থেকে পণ্যের তালিকা আনা গেল না। সাইট চালু আছে কিনা দেখে আবার চেষ্টা করুন।");
}

export async function searchSiteProducts(store: StoreRecord, q: string): Promise<SiteProduct[]> {
  if (siteSourceFor(store) === "shopify") return (await searchShopifyProducts(store.id, q)).map((p) => ({ ...p, source: "shopify" as const }));
  const query: Record<string, string> = { per_page: "24" };
  if (q.trim()) query.search = q.trim().slice(0, 60);
  const data = await storeApi(store, "products", query);
  return (Array.isArray(data) ? data : []).map((p) => toSiteProduct(p as StoreApiProduct)).filter((p): p is SiteProduct => p !== null);
}

/** One product, with its photo copied into the shop's landing photos (so the page never depends on the site's image links). */
export async function importSiteProduct(store: StoreRecord, id: string): Promise<SiteProduct & { image: string }> {
  if (!/^\d{1,16}$/.test(id)) throw new HttpError(400, "পণ্যটা পাওয়া যায়নি।");
  let product: SiteProduct | null;
  if (siteSourceFor(store) === "shopify") {
    const found = await getShopifyProduct(store.id, id);
    product = found ? { ...found, source: "shopify" } : null;
  } else {
    product = toSiteProduct((await storeApi(store, `products/${id}`, {})) as StoreApiProduct);
  }
  if (!product) throw new HttpError(404, "পণ্যটা পাওয়া যায়নি। পণ্যটা কি প্রকাশ (publish) করা আছে?");
  let image = "";
  const url = product.imageUrl;
  if (url && /^https?:\/\//i.test(url) && pushableSite(url)) {
    const response = await fetch(url, { signal: AbortSignal.timeout(12_000) }).catch(() => null);
    const type = (response?.headers.get("content-type") ?? "").split(";")[0].trim();
    if (response?.ok && /^image\/(jpeg|png|webp)$/.test(type)) {
      const bytes = Buffer.from(await response.arrayBuffer());
      image = await saveImage(store.id, `data:${type};base64,${bytes.toString("base64")}`).catch(() => "");
    }
  }
  return { ...product, image };
}
