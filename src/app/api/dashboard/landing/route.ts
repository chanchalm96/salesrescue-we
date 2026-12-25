import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { hasFeature, storePlanLimits } from "@/lib/billing";
import { json, readJson, toErrorResponse } from "@/lib/http";
import { getDomain } from "@/lib/landing/domains";
import { createPage, listPages } from "@/lib/landing/pages";
import { siteSourceFor } from "@/lib/landing/site-products";
import { listStock } from "@/lib/stock";

export async function GET() {
  await connection();
  try {
    const store = await requireOwner();
    const [pages, stock, domain, limits] = await Promise.all([listPages(store.id), listStock(store.id).catch(() => []), getDomain(store.id).catch(() => null), storePlanLimits(store)]);
    return json({
      ok: true,
      storeSlug: store.slug,
      logoUrl: store.logoUpdatedAt ? `/api/public/logo/${store.id}?v=${new Date(store.logoUpdatedAt).getTime()}` : null,
      pages,
      stock: stock.map((s) => ({ id: s.id, name: s.name, available: s.available })),
      site: siteSourceFor(store),
      domain,
      domainAllowed: hasFeature(limits, "custom_domain"),
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** Body: { design, productName, price, oldPrice } */
export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    const body = await readJson(request);
    const page = await createPage(store, body as never);
    return json({ ok: true, page });
  } catch (error) {
    return toErrorResponse(error);
  }
}
