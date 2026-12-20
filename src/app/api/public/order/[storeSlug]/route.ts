import { connection } from "next/server";
import { BLOCKED_CUSTOMER_MESSAGE, customerRiskView } from "@/lib/customer-risk";
import { assertTrx, draftFromBody } from "@/lib/draft";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { findIncompleteLead, upsertLead } from "@/lib/leads";
import { evaluateOrderRisk } from "@/lib/risk-engine";
import { findStoreBySlug } from "@/lib/stores";

export async function POST(request: Request, context: { params: Promise<{ storeSlug: string }> }) {
  await connection();
  try {
    const { storeSlug } = await context.params;
    const store = await findStoreBySlug(storeSlug);
    if (!store) throw new HttpError(404, "এই স্টোরের অর্ডার পেজ পাওয়া যায়নি।");
    const body = await readJson(request);
    const draft = draftFromBody(body, "facebook", "ordered");
    if (!draft.customerName) throw new HttpError(400, "আপনার নাম দিন।");
    if (!draft.address) throw new HttpError(400, "ঠিকানা দিন।");
    if (!draft.productSummary) throw new HttpError(400, "পণ্যের নাম দিন।");
    if (draft.cartValue <= 0) throw new HttpError(400, "পণ্যের দাম দিন।");

    const existing = await findIncompleteLead(store.id, draft.phoneNormalized);
    const risk = await evaluateOrderRisk({
      store,
      phoneNormalized: draft.phoneNormalized,
      isDhaka: draft.isDhaka,
      excludeLeadId: existing?.id,
      orderTotal: draft.cartValue,
    });
    const savedWith = (status: typeof draft.status, trx: string | null) =>
      upsertLead(store, { ...draft, status, advanceTrxId: trx }, { existingId: existing?.id, risk });
    if (risk.codDecision === "blocked") {
      const saved = await savedWith("blocked", null);
      return json({ ok: false, code: "blocked", message: BLOCKED_CUSTOMER_MESSAGE, leadId: saved.lead.id }, 403);
    }
    if (risk.codDecision === "partial_cod" && (store.bkashNumber || store.nagadNumber)) {
      const trx = textField(body.advanceTrxId ?? body.trxId, 40);
      if (!trx) {
        await savedWith("incomplete", null);
        return json({ ...customerRiskView(store, risk), code: "advance_required" }, 422);
      }
      assertTrx(trx);
      draft.advanceTrxId = trx;
    }
    const saved = await savedWith(draft.status, draft.advanceTrxId);
    return json({
      ...customerRiskView(store, saved.risk),
      ok: true,
      leadId: saved.lead.id,
      status: saved.lead.status,
      message: "অর্ডার সেভ হয়েছে। স্টোর শীঘ্রই যোগাযোগ করবে।",
    });
  } catch (error) {
    return toErrorResponse(error, false, "customer");
  }
}
