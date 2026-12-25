import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { checkPayoutFile, settleFromFile } from "@/lib/payout-file";
import { readSheet } from "@/lib/sheet-read";

const MAX_BYTES = 4 * 1024 * 1024;

/** Check a courier payment file against the shop's parcels; with confirm, mark them paid. */
export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    const body = await readJson(request);
    const raw = typeof body.file === "string" ? body.file : "";
    const buf = Buffer.from(raw, "base64");
    if (!buf.length) throw new HttpError(400, "ফাইল বাছুন।");
    if (buf.length > MAX_BYTES) throw new HttpError(400, "ফাইলটা অনেক বড় (৪ MB-এর বেশি)।");
    let table: string[][];
    try {
      table = readSheet(buf);
    } catch {
      throw new HttpError(400, "ফাইলটা পড়া যায়নি। CSV বা Excel (.xlsx) ফাইল দিন।");
    }
    const check = await checkPayoutFile(store.id, table);
    if (body.confirm === true) {
      const done = await settleFromFile(store.id, check, textField(body.note, 120) || "কুরিয়ারের পেমেন্ট ফাইল থেকে");
      return json({ ok: true, settled: done });
    }
    return json({ ok: true, check });
  } catch (error) {
    return toErrorResponse(error);
  }
}
