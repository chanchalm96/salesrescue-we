import { connection } from "next/server";
import { HttpError, json, readJson, toErrorResponse } from "@/lib/http";
import { adInfoFromRequest } from "@/lib/ad-info";
import { requestClientIp } from "@/lib/courier-access";
import { placeLandingOrder } from "@/lib/landing/order";
import { findPageById } from "@/lib/landing/pages";

export async function POST(request: Request, context: { params: Promise<{ pageId: string }> }) {
  await connection();
  try {
    const { pageId } = await context.params;
    const found = await findPageById(pageId);
    if (!found || !found.page.published) throw new HttpError(404, "এই পেজে এখন অর্ডার নেওয়া হচ্ছে না।");
    const body = await readJson(request);
    const result = await placeLandingOrder(found.store, found.page, body, { ip: requestClientIp(request), ad: adInfoFromRequest(body, request) });
    return json(result.body, result.status);
  } catch (error) {
    return toErrorResponse(error, false, "customer");
  }
}
