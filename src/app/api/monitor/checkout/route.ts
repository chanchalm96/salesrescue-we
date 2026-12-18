import { connection } from "next/server";
import { runCheckoutMonitor } from "@/lib/checkout-monitor";
import { HttpError, isCronRequest, json, toErrorResponse } from "@/lib/http";

/** Called every 5 minutes by the hosting cron job. */
export async function POST(request: Request) {
  await connection();
  try {
    if (!isCronRequest(request)) throw new HttpError(401, "অনুমতি নেই।");
    const result = await runCheckoutMonitor();
    return json({ ok: true, ...result });
  } catch (error) {
    return toErrorResponse(error);
  }
}
