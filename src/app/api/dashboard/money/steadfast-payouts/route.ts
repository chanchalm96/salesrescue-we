import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { loadCourier } from "@/lib/courier-booking";
import { getSql } from "@/lib/db";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { checkPayoutFile, settleFromFile } from "@/lib/payout-file";
import { SteadfastError, steadfastPayoutTable, steadfastPayouts, type SteadfastKeys } from "@/lib/steadfast";

const NOTE_PREFIX = "Steadfast পেমেন্ট ";

async function steadfastKeys(storeId: string): Promise<SteadfastKeys | null> {
  const courier = await loadCourier(storeId);
  return courier.provider === "steadfast" && courier.keys ? courier.keys : null;
}

function courierError(error: unknown): unknown {
  return error instanceof SteadfastError ? new HttpError(400, error.message) : error;
}

/** Steadfast's recent payouts to the shop, and which ones were already matched here. */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    const keys = await steadfastKeys(store.id);
    if (!keys) return json({ ok: true, connected: false, payouts: [] });
    const page = Math.min(Math.max(Number(new URL(request.url).searchParams.get("page")) || 1, 1), 20);
    const payouts = await steadfastPayouts(keys, page).catch((error) => {
      throw courierError(error);
    });
    const notes = (await getSql().query(
      `SELECT note FROM cod_settlements WHERE store_id = $1 AND note LIKE $2 AND created_at > now() - interval '400 days'`,
      [store.id, `${NOTE_PREFIX}%`],
    )) as { note: string }[];
    const done = new Set(notes.map((n) => n.note.slice(NOTE_PREFIX.length).trim()));
    return json({ ok: true, connected: true, payouts: payouts.map((p) => ({ ...p, matched: done.has(p.id) })) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** Check one Steadfast payout's parcels against the shop's orders; with confirm, mark them paid. */
export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    const body = await readJson(request);
    const payoutId = textField(body.payoutId, 40);
    if (!/\d/.test(payoutId)) throw new HttpError(400, "কোন পেমেন্ট মেলাবেন, বাছুন।");
    const keys = await steadfastKeys(store.id);
    if (!keys) throw new HttpError(400, "Steadfast যুক্ত নেই। কানেকশন হাবে Steadfast যুক্ত করুন।");
    const table = await steadfastPayoutTable(keys, payoutId).catch((error) => {
      throw courierError(error);
    });
    if (table.length < 2) throw new HttpError(400, "এই পেমেন্টের পার্সেলের তালিকা Steadfast থেকে আসেনি। Steadfast প্যানেল থেকে পেমেন্টের ফাইল নামিয়ে নিচে দিন।");
    const check = await checkPayoutFile(store.id, table);
    if (body.confirm === true) {
      const done = await settleFromFile(store.id, check, `${NOTE_PREFIX}${payoutId}`);
      return json({ ok: true, settled: done });
    }
    return json({ ok: true, check });
  } catch (error) {
    return toErrorResponse(error);
  }
}
