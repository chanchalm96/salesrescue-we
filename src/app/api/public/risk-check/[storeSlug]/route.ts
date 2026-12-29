import { connection } from "next/server";
import { buyerRiskView, customerRiskView } from "@/lib/customer-risk";
import { draftFromBody } from "@/lib/draft";
import { corsJson, HttpError, json, readJson, toErrorResponse } from "@/lib/http";
import { upsertLead } from "@/lib/leads";
import { findStoreBySlug } from "@/lib/stores";

export function OPTIONS() {
  return corsJson({ ok: true });
}

export async function POST(request: Request, context: { params: Promise<{ storeSlug: string }> }) {
  await connection();
  try {
    const { storeSlug } = await context.params;
    const store = await findStoreBySlug(storeSlug);
    if (!store) throw new HttpError(404, "এই স্টোরের অর্ডার পেজ পাওয়া যায়নি।");
    const body = await readJson(request);
    const draft = draftFromBody(body, "facebook", "incomplete");
    const saved = await upsertLead(store, draft);
    const view = buyerRiskView(customerRiskView(store, saved.risk));
    if (!view.ok) return json({ ...view, leadId: saved.lead.id }, 403);
    return json({ ...view, leadId: saved.lead.id });
  } catch (error) {
    return toErrorResponse(error, false, "customer");
  }
}
