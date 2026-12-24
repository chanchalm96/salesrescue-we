import { connection } from "next/server";
import { getSql } from "@/lib/db";
import { json, readJson, toErrorResponse } from "@/lib/http";
import { requirePluginStore } from "@/lib/plugin";
import { ackStockMoves, pendingStockMoves } from "@/lib/stock-sync";

/**
 * Stock changes the website should make, for orders it doesn't know about (Facebook, Messenger,
 * typed in). Body `{ ack?: [{ id, ok, stock?, error? }] }` reports the last batch first.
 * Answer `{ enabled, moves: [{ id, productId, name, qty, kind }] }`: qty is negative to take out
 * of stock (sold) and positive to put back (returned).
 */
export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request).catch(() => ({}) as Record<string, unknown>);
    const store = await requirePluginStore(request, body);
    const acked = await ackStockMoves(store.id, body.ack);
    const rows = (await getSql().query(`SELECT stock_sync FROM stores WHERE id = $1`, [store.id])) as { stock_sync: boolean }[];
    const enabled = Boolean(rows[0]?.stock_sync);
    return json({ ok: true, enabled, acked, moves: enabled ? await pendingStockMoves(store.id) : [] });
  } catch (error) {
    return toErrorResponse(error);
  }
}
