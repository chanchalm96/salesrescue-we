import { connection } from "next/server";
import { json, readJson } from "@/lib/http";
import { findPageById } from "@/lib/landing/pages";
import { scheduleLeftOrderAlert } from "@/lib/order-left";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Sent (sendBeacon) when a buyer who typed a phone number leaves the page without ordering. */
export async function POST(request: Request, context: { params: Promise<{ pageId: string }> }) {
  await connection();
  try {
    const { pageId } = await context.params;
    const body = await readJson(request);
    const leadId = typeof body.leadId === "string" ? body.leadId : "";
    if (!UUID.test(leadId)) return json({ ok: false }, 400);
    const found = await findPageById(pageId);
    if (found) scheduleLeftOrderAlert(found.store.id, leadId);
    return json({ ok: true });
  } catch {
    return json({ ok: false }, 400);
  }
}
