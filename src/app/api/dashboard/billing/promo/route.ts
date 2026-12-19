import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { json, readJson, toErrorResponse } from "@/lib/http";
import { cleanPromoCode, findUsablePromo } from "@/lib/promo";

/** Checks a promo code before the shop pays, so the amount to send is right. */
export async function POST(request: Request) {
  await connection();
  try {
    await requireStore();
    const body = await readJson(request);
    const promo = await findUsablePromo(cleanPromoCode(body.code));
    return json({ ok: true, code: promo.code, percentOff: promo.percentOff });
  } catch (error) {
    return toErrorResponse(error);
  }
}
