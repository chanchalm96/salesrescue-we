import { connection } from "next/server";
import { getSql } from "@/lib/db";
import { json, readJson, toErrorResponse } from "@/lib/http";
import { requirePluginStore } from "@/lib/plugin";
import { saveSiteCatalog } from "@/lib/stock-sync";

/**
 * The website sends its products with stock (WooCommerce plugin, or a custom site's developer):
 * `{ products: [{ id, name, sku?, stock }] }`, the whole list each time.
 * Answers whether the shop turned on stock sync.
 */
export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request);
    const store = await requirePluginStore(request, body);
    const saved = await saveSiteCatalog(store.id, body.products);
    const rows = (await getSql().query(`SELECT stock_sync FROM stores WHERE id = $1`, [store.id])) as { stock_sync: boolean }[];
    return json({ ok: true, saved, enabled: Boolean(rows[0]?.stock_sync) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
