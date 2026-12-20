import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { isCronRequest, json, toErrorResponse } from "@/lib/http";
import { runAccountReminders } from "@/lib/email-reminders";
import { pruneMessenger } from "@/lib/messenger";
import { processRecoverySms } from "@/lib/sms";

export async function POST(request: Request) {
  await connection();
  try {
    const cron = isCronRequest(request);
    let storeId: string | undefined;
    if (!cron) {
      const store = await requireStore();
      storeId = store.id;
    }
    const result = await processRecoverySms(storeId);
    if (cron) {
      await pruneMessenger();
      await runAccountReminders().catch((error) => console.error("reminders", error));
    }
    return json({ ok: true, scope: cron ? "all" : "store", ...result });
  } catch (error) {
    return toErrorResponse(error);
  }
}
