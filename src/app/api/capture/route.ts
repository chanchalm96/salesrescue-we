import { connection } from "next/server";
import { customerRiskView } from "@/lib/customer-risk";
import { draftFromBody } from "@/lib/draft";
import { corsJson, HttpError, readJson, textField, toErrorResponse } from "@/lib/http";
import { upsertLead } from "@/lib/leads";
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
    const draft = draftFromBody(body, textField(body.source, 40) || "snippet", "incomplete");
    const saved = await upsertLead(store, draft);
    return corsJson({
      ...customerRiskView(store, saved.risk),
      leadId: saved.lead.id,
      status: saved.lead.status,
    });
  } catch (error) {
    return toErrorResponse(error, true);
  }
}
