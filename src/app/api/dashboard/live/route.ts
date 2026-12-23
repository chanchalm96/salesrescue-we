import { after, connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { json, toErrorResponse } from "@/lib/http";
import { refreshCourierStatuses } from "@/lib/courier-booking";
import { runAccountReminders } from "@/lib/email-reminders";
import { sendUpdateNotices } from "@/lib/fcm";
import { newLeadsSince } from "@/lib/leads";

/** Polled by an open shop panel: which leads arrived since the last check. */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    after(() => runAccountReminders().catch((error) => console.error("reminders", error)));
    after(() => sendUpdateNotices().catch((error) => console.error("update notices", error)));
    if (store.courierBooking) after(() => refreshCourierStatuses(store.id).catch((error) => console.error("courier refresh", error)));
    const params = new URL(request.url).searchParams;
    // The app's notification page asks for more than the panel's toasts need.
    return json({ ok: true, ...(await newLeadsSince(store.id, params.get("since"), Number(params.get("limit")) || 5)) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
