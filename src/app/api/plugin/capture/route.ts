import { connection } from "next/server";
import { ingestPluginCapture } from "@/lib/capture";
import { json, readJson, toErrorResponse } from "@/lib/http";
import { requirePluginStore } from "@/lib/plugin";

/** Checkout capture relayed by the WooCommerce plugin's own server (key in the header, not in the page). */
export async function POST(request: Request) {
  await connection();
  try {
    const body: Record<string, unknown> = await readJson(request).catch(() => ({}));
    const store = await requirePluginStore(request, {});
    const saved = await ingestPluginCapture(store, body, request);
    return json({ ok: true, leadId: saved.lead.id });
  } catch (error) {
    return toErrorResponse(error);
  }
}
