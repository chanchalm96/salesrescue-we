import { connection } from "next/server";
import {
  PUBLIC_FRAUD_LIMIT_ERROR,
  PUBLIC_FRAUD_SETUP_ERROR,
  fetchBdCourier,
} from "@/lib/courier";
import {
  hashIp,
  readFreshFraudCache,
  rememberFraudCache,
  reportsFromSummary,
  requestClientIp,
  reservePublicCheck,
} from "@/lib/courier-access";
import { DatabaseConfigError } from "@/lib/db";
import { HttpError, json, readJson, toErrorResponse } from "@/lib/http";
import { dhakaTodayKey } from "@/lib/overview-series";
import { normalizeBdPhone } from "@/lib/phone";

export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request);
    const phone = normalizeBdPhone(typeof body.phone === "string" ? body.phone : "");
    if (!phone.ok) throw new HttpError(400, "সঠিক বাংলাদেশি মোবাইল নম্বর দিন।");

    const apiKey = process.env.BDCOURIER_API_KEY?.trim() ?? "";
    if (!apiKey) return json({ error: PUBLIC_FRAUD_SETUP_ERROR }, 503);

    const slot = await reservePublicCheck(hashIp(requestClientIp(request)), dhakaTodayKey());
    if (!slot.ok) return json({ error: PUBLIC_FRAUD_LIMIT_ERROR, limitReached: true }, 429);

    const cached = await readFreshFraudCache(phone.phone);
    if (cached) {
      return json({
        phone: phone.phone,
        summary: cached,
        reports: reportsFromSummary(cached),
        cached: true,
        remainingChecks: slot.remainingChecks,
      });
    }

    const live = await fetchBdCourier(apiKey, phone.phone);
    if (!live.ok) return json({ error: live.error }, 502);
    await rememberFraudCache(phone.phone, live.payload);
    return json({
      phone: phone.phone,
      summary: live.summary,
      reports: reportsFromSummary(live.summary),
      cached: false,
      remainingChecks: slot.remainingChecks,
    });
  } catch (error) {
    if (error instanceof DatabaseConfigError) return json({ error: PUBLIC_FRAUD_SETUP_ERROR }, 503);
    return toErrorResponse(error, false, "customer");
  }
}
