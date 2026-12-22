import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { json, readJson, toErrorResponse } from "@/lib/http";
import { labelLeads, markLabelsPrinted, parseLabelIds, unprintedLabelCount } from "@/lib/labels";

/** The unprinted count; with ?list=1 also the labels to print (the ids given, or every unprinted one), for the app. */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const url = new URL(request.url);
    const unprinted = await unprintedLabelCount(store.id);
    if (url.searchParams.get("list") !== "1") return json({ ok: true, unprinted });
    const leads = await labelLeads(store.id, parseLabelIds(url.searchParams.get("ids")));
    return json({ ok: true, unprinted, store: { name: store.name, phone: store.phone }, leads });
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
