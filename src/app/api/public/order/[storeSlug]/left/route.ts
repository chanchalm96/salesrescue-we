import { connection } from "next/server";
import { json, readJson } from "@/lib/http";
import { scheduleLeftOrderAlert } from "@/lib/order-left";
import { findStoreBySlug } from "@/lib/stores";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Sent by the order page (sendBeacon) when the buyer closes or leaves it. */
export async function POST(request: Request, context: { params: Promise<{ storeSlug: string }> }) {
  await connection();
  try {
    const { storeSlug } = await context.params;
    const body = await readJson(request);
    const leadId = typeof body.leadId === "string" ? body.leadId : "";
    if (!UUID.test(leadId)) return json({ ok: false }, 400);
    const store = await findStoreBySlug(storeSlug);
    if (store) scheduleLeftOrderAlert(store.id, leadId);
    return json({ ok: true });
  } catch {
    return json({ ok: false }, 400);
  }
}
