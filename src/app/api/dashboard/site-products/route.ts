import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { json, toErrorResponse } from "@/lib/http";
import { searchSiteProducts, siteSourceFor } from "@/lib/landing/site-products";

/**
 * GET ?q= : the shop's website products (WooCommerce or Shopify) for the "new lead" form,
 * so the product name and price can be picked instead of typed. Team members may use it too.
 * { source: null } when no website is linked.
 */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const source = siteSourceFor(store);
    const q = (new URL(request.url).searchParams.get("q") ?? "").trim();
    if (!source || q.length < 2) return json({ ok: true, source, products: [] });
    const found = await searchSiteProducts(store, q);
    const products = found.slice(0, 8).map((p) => ({ id: p.id, name: p.name, price: p.price, image: /^https:\/\//i.test(p.imageUrl) ? p.imageUrl : "", inStock: p.inStock, source: p.source, options: p.options.slice(0, 12) }));
    return json({ ok: true, source, products });
  } catch (error) {
    return toErrorResponse(error);
  }
}
