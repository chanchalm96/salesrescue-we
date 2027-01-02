import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { json, toErrorResponse } from "@/lib/http";
import { searchSiteProducts, siteSourceFor, type SiteProduct } from "@/lib/landing/site-products";
import { rankProducts, searchPanelProducts, searchWords, type PickProduct } from "@/lib/product-search";

/**
 * GET ?q= : products for the "product" box of the order forms (new lead, lead details).
 * With WooCommerce or Shopify connected: the website's products (with real IDs, so a website order
 * can be made). The site's own search needs every word, so when it finds little each word is also
 * searched on its own and the closest names go first ("visor glass cover" finds "Visor Glass").
 * Without a website: the products the shop keeps in the panel (stock list and landing pages).
 * Team members may use it too.
 */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const site = siteSourceFor(store);
    const q = (new URL(request.url).searchParams.get("q") ?? "").trim();
    if (q.length < 2) return json({ ok: true, source: site ?? "panel", products: [] });
    if (!site) return json({ ok: true, source: "panel", products: await searchPanelProducts(store.id, q) });
    const typed = [...new Set(searchWords(q))];
    const found = new Map<string, SiteProduct>();
    for (const p of await searchSiteProducts(store, q)) found.set(p.id, p);
    if (found.size < 4 && typed.length > 1) {
      const singles = typed.filter((w) => w.length >= 3).sort((a, b) => b.length - a.length).slice(0, 4);
      const lists = await Promise.all(singles.map((w) => searchSiteProducts(store, w).catch(() => [])));
      for (const list of lists) for (const p of list) if (!found.has(p.id)) found.set(p.id, p);
    }
    const products: PickProduct[] = rankProducts([...found.values()], q, 8, 8).map((p) => ({
      id: p.id,
      name: p.name,
      price: p.price,
      image: /^https:\/\//i.test(p.imageUrl) ? p.imageUrl : "",
      inStock: p.inStock,
      source: p.source,
      options: p.options.slice(0, 12),
    }));
    return json({ ok: true, source: site, products });
  } catch (error) {
    return toErrorResponse(error);
  }
}
