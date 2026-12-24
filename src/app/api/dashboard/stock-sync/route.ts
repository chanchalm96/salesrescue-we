import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { HttpError, json, readJson, toErrorResponse } from "@/lib/http";
import { connectShopify, disconnectShopify, syncShopifyStock } from "@/lib/shopify-stock";
import { retryFailedMoves, setStockSync, stockSyncView, storeHasWebsite } from "@/lib/stock-sync";

/** Website stock (WooCommerce, Shopify, custom site): the copy of the site's products and the sync state. */
export async function GET() {
  await connection();
  try {
    const store = await requireOwner();
    return json({ ok: true, website: storeHasWebsite(store), platforms: store.platforms, apiKey: store.apiKey, sync: await stockSyncView(store.id) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * `{ enabled, lowAlert? }` turns the sync on or off; `{ retry: true }` tries failed changes again;
 * `{ shopify: { domain, token } }` or `{ shopify: { domain, clientId, clientSecret } }` connects Shopify;
 * `{ refresh: true }` reloads Shopify products now.
 */
export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    const body = await readJson(request);
    let notice: string | undefined;
    if (body.shopify && typeof body.shopify === "object") {
      const s = body.shopify as Record<string, unknown>;
      const name = await connectShopify(store.id, { domain: s.domain, token: s.token, clientId: s.clientId, clientSecret: s.clientSecret });
      notice = `Shopify যুক্ত হয়েছে: ${name}`;
    } else if (body.retry === true) {
      await retryFailedMoves(store.id);
    } else if (body.refresh === true) {
      await syncShopifyStock(store.id, true);
    } else if (typeof body.enabled === "boolean") {
      await setStockSync(store.id, body.enabled, body.lowAlert);
    } else if (body.lowAlert !== undefined) {
      const rows = await stockSyncView(store.id);
      await setStockSync(store.id, rows.enabled, body.lowAlert);
    } else {
      throw new HttpError(400, "কী করতে হবে বোঝা যায়নি।");
    }
    return json({ ok: true, notice, sync: await stockSyncView(store.id) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE() {
  await connection();
  try {
    const store = await requireOwner();
    await disconnectShopify(store.id);
    return json({ ok: true, sync: await stockSyncView(store.id) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
