import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { json, readJson, toErrorResponse } from "@/lib/http";
import { markLabelsPrinted, parseLabelIds, unprintedLabelCount } from "@/lib/labels";

export async function GET() {
  await connection();
  try {
    const store = await requireStore();
    return json({ ok: true, unprinted: await unprintedLabelCount(store.id) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** Marks labels printed after the print dialog closes, so "print the rest" skips them. */
export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const body = await readJson(request);
    const ids = parseLabelIds(Array.isArray(body.ids) ? body.ids.join(",") : String(body.ids ?? ""));
    const marked = await markLabelsPrinted(store.id, ids);
    return json({ ok: true, marked, unprinted: await unprintedLabelCount(store.id) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
