import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { HttpError, json, readJson, toErrorResponse } from "@/lib/http";
import { importSiteProduct, searchSiteProducts, siteSourceFor } from "@/lib/landing/site-products";

/** GET ?q= : the shop's website products (or { source: null } when no website is linked). ?check=1 only says which site. */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    const source = siteSourceFor(store);
    const url = new URL(request.url);
    if (!source || url.searchParams.get("check")) return json({ ok: true, source, products: [] });
    const products = await searchSiteProducts(store, url.searchParams.get("q") ?? "");
    return json({ ok: true, source, products });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** Body: { id } — the product with its photo saved, ready to put on the page. */
export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    const body = await readJson(request);
    if (typeof body.id !== "string") throw new HttpError(400, "পণ্য বেছে নিন।");
    const product = await importSiteProduct(store, body.id);
    return json({ ok: true, product });
  } catch (error) {
    return toErrorResponse(error);
  }
}
