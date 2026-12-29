import { after, connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { json, toErrorResponse } from "@/lib/http";
import { refreshCourierStatuses } from "@/lib/courier-booking";
import { runAccountReminders } from "@/lib/email-reminders";
import { sendUpdateNotices } from "@/lib/fcm";
import { syncShopifyStockSoon } from "@/lib/shopify-stock";
import { newLeadsSince, parcelNewsSince, revealQuietLeads } from "@/lib/leads";

/** Polled by an open shop panel: which leads arrived since the last check. */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    after(() => runAccountReminders().catch((error) => console.error("reminders", error)));
    after(() => sendUpdateNotices().catch((error) => console.error("update notices", error)));
    after(() => syncShopifyStockSoon(store.id).catch((error) => console.error("shopify stock", error)));
    if (store.courierBooking) after(() => refreshCourierStatuses(store.id).catch((error) => console.error("courier refresh", error)));
    const params = new URL(request.url).searchParams;
    // The app's notification page asks for more than the panel's toasts need.
    const since = params.get("since");
    // The timer that shows unfinished checkouts after 10 minutes is lost on a restart; an open panel catches up here.
    await revealQuietLeads(store.id).catch(() => 0);
    const leads = await newLeadsSince(store.id, since, Number(params.get("limit")) || 5);
    // The app's bell also lists parcel news (delivered, returned, delivery problems).
    const parcels = params.get("parcels") === "1" && since ? await parcelNewsSince(store.id, since, Number(params.get("limit")) || 30) : null;
    return json({ ok: true, ...leads, ...(parcels ? { parcels: parcels.parcels, parcelAlerts: parcels.alerts } : {}) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
