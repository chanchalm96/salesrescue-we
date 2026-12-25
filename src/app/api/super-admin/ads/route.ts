import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { adsReport } from "@/lib/ads-report";
import { json, toErrorResponse } from "@/lib/http";
import { sitePixelId } from "@/lib/site-pixel";

export async function GET(request: Request) {
  await connection();
  try {
    await requireAdmin();
    const asked = Number(new URL(request.url).searchParams.get("days"));
    const days = [7, 30, 90].includes(asked) ? asked : 30;
    const report = await adsReport(days);
    return json({ ok: true, days, ...report, pixelId: sitePixelId(), capiOn: Boolean(sitePixelId() && process.env.SR_META_CAPI_TOKEN) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
