import { connection } from "next/server";
import { BLOCKED_CUSTOMER_MESSAGE, buyerRiskView, customerRiskView } from "@/lib/customer-risk";
import { assertTrx, draftFromBody } from "@/lib/draft";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { findIncompleteLead, upsertLead } from "@/lib/leads";
import { evaluateOrderRisk } from "@/lib/risk-engine";
import { findStoreBySlug } from "@/lib/stores";
import { requestClientIp } from "@/lib/courier-access";
import { buyerIpHash } from "@/lib/buyer-ip";
import { adInfoFromRequest, saveAdInfo } from "@/lib/ad-info";
import { buyerOnVpn, markLeadFromVpn, smsReady } from "@/lib/vpn-check";
import { markLeadOtpVerified, otpApplies, recentlyVerified, sendOrderOtp, verifyOrderOtp } from "@/lib/order-otp";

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
    const ipHash = buyerIpHash(requestClientIp(request));
    const risk = await evaluateOrderRisk({
      store,
      phoneNormalized: draft.phoneNormalized,
      isDhaka: draft.isDhaka,
      excludeLeadId: existing?.id,
      orderTotal: draft.cartValue,
      ipHash,
    });
    const savedWith = (status: typeof draft.status, trx: string | null) =>
      upsertLead(store, { ...draft, status, advanceTrxId: trx }, { existingId: existing?.id, risk, ipHash });
    if (risk.codDecision === "blocked") {
      const saved = await savedWith("blocked", null);
      return json({ ok: false, code: "blocked", message: BLOCKED_CUSTOMER_MESSAGE, leadId: saved.lead.id }, 403);
    }
    if (risk.codDecision === "partial_cod" && (store.bkashNumber || store.nagadNumber)) {
      const trx = textField(body.advanceTrxId ?? body.trxId, 40);
      if (!trx) {
        await savedWith("incomplete", null);
        return json({ ...buyerRiskView(customerRiskView(store, risk)), code: "advance_required" }, 422);
      }
      assertTrx(trx);
      draft.advanceTrxId = trx;
    }
    // A risky number that isn't paying an advance confirms it's really theirs with an SMS code.
    let otpVerified = false;
    // A buyer behind a VPN or proxy (when the shop checks for it) confirms the number with a code too.
    const vpn = await buyerOnVpn(store, requestClientIp(request));
    if (!draft.advanceTrxId && draft.phoneNormalized && (otpApplies(store, risk) || (vpn && smsReady(store)))) {
      if (await recentlyVerified(store.id, draft.phoneNormalized)) {
        otpVerified = true;
      } else {
        const otpCode = textField(body.otpCode, 12);
        if (!otpCode) {
          const { sent } = await sendOrderOtp(store, draft.phoneNormalized);
          return json(
            {
              ok: false,
              code: "otp_required",
              sent,
              message: sent
                ? "আপনার নম্বরে একটি ৬ সংখ্যার কোড পাঠানো হয়েছে। কোডটি দিয়ে অর্ডার নিশ্চিত করুন।"
                : "কোড একটু আগেই পাঠানো হয়েছে। SMS দেখে কোডটি দিন।",
            },
            422,
          );
        }
        await verifyOrderOtp(store.id, draft.phoneNormalized, otpCode);
        otpVerified = true;
      }
    }
    const saved = await savedWith(draft.status, draft.advanceTrxId);
    if (otpVerified) await markLeadOtpVerified(store.id, saved.lead.id).catch(() => undefined);
    if (vpn) await markLeadFromVpn(store.id, saved.lead.id).catch(() => undefined);
    await saveAdInfo(store.id, saved.lead.id, adInfoFromRequest(body, request)).catch(() => undefined);
    return json({
      ...buyerRiskView(customerRiskView(store, saved.risk)),
      ok: true,
      leadId: saved.lead.id,
      status: saved.lead.status,
      message: "অর্ডার সেভ হয়েছে। স্টোর শীঘ্রই যোগাযোগ করবে।",
    });
  } catch (error) {
    return toErrorResponse(error, false, "customer");
  }
}
