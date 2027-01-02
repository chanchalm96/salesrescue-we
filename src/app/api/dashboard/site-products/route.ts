import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { json, toErrorResponse } from "@/lib/http";
import { searchSiteProducts, siteSourceFor, type SiteProduct } from "@/lib/landing/site-products";

/** Lower-case words of 2+ letters, without punctuation. */
function words(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 2);
}

/** How well a product name fits what was typed: whole words count most, then parts of words. */
function score(name: string, typed: string[]): number {
  const have = words(name);
  const exact = typed.join(" ");
  // The exact name typed comes first, then names holding the typed words in that order, then all the words.
  if (have.join(" ") === exact) return 1000;
  const joined = ` ${have.join(" ")} `;
  let total = 0;
  if (joined.includes(` ${exact} `)) total += 500;
  // Still typing the last word: "visor glas" should put "Visor Glass ..." on top.
  else if (joined.includes(` ${exact}`)) total += 200;
  if (typed.every((w) => have.includes(w))) total += 100;
  for (const w of typed) {
    if (have.includes(w)) total += 3;
    else if (have.some((h) => h.startsWith(w) || w.startsWith(h) && h.length >= 3)) total += 2;
    else if (have.some((h) => h.includes(w) || (w.length >= 4 && h.includes(w.slice(0, -1))))) total += 1;
  }
  return total;
}

/**
 * GET ?q= : the shop's website products (WooCommerce or Shopify) for the "new lead" form,
 * so the product name and price can be picked instead of typed. Team members may use it too.
 * The site's own search needs every word to match, so when it finds little we also look for
 * each word on its own and put the closest names first ("visor glass cover" finds "Visor Glass").
 * { source: null } when no website is linked.
 */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const source = siteSourceFor(store);
    const q = (new URL(request.url).searchParams.get("q") ?? "").trim();
    if (!source || q.length < 2) return json({ ok: true, source, products: [] });
    const typed = [...new Set(words(q))];
    const found = new Map<string, SiteProduct>();
    for (const p of await searchSiteProducts(store, q)) found.set(p.id, p);
    if (found.size < 4 && typed.length > 1) {
      const singles = typed.filter((w) => w.length >= 3).sort((a, b) => b.length - a.length).slice(0, 4);
      const lists = await Promise.all(singles.map((w) => searchSiteProducts(store, w).catch(() => [])));
      for (const list of lists) for (const p of list) if (!found.has(p.id)) found.set(p.id, p);
    }
    const ranked = [...found.values()]
      .map((p, i) => ({ p, s: score(p.name, typed), i }))
      .filter((r) => r.s > 0 || r.i < 8)
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .slice(0, 8)
      .map(({ p }) => p);
    const products = ranked.map((p) => ({
      id: p.id,
      name: p.name,
      price: p.price,
      image: /^https:\/\//i.test(p.imageUrl) ? p.imageUrl : "",
      inStock: p.inStock,
      source: p.source,
      options: p.options.slice(0, 12),
    }));
    return json({ ok: true, source, products });
  } catch (error) {
    return toErrorResponse(error);
  }
}
