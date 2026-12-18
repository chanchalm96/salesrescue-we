import { connection } from "next/server";
import { draftFromBody } from "@/lib/draft";
import { corsJson, HttpError, moneyField, readJson, textField, toErrorResponse } from "@/lib/http";
import { markRecoveredByPhone } from "@/lib/leads";
import { findStoreByApiKey } from "@/lib/stores";

export function OPTIONS() {
  return corsJson({ ok: true });
}

export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request);
    const apiKey = textField(body.apiKey, 160);
    if (!apiKey) throw new HttpError(401, "API কী সঠিক নয়।");
    const store = await findStoreByApiKey(apiKey);
    if (!store) throw new HttpError(401, "API কী সঠিক নয়।");
    const draft = draftFromBody(body, "webhook", "ordered");
    const cartValue = body.cartValue == null && body.amount == null ? null : moneyField(body.cartValue ?? body.amount);
    const result = await markRecoveredByPhone(store, {
      phoneRaw: draft.phoneRaw,
      phoneNormalized: draft.phoneNormalized,
      externalOrderId: draft.externalOrderId,
      cartValue,
    });
    return corsJson({ ok: true, ...result });
  } catch (error) {
    return toErrorResponse(error, true);
  }
}
