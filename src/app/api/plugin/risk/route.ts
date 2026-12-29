import { connection } from "next/server";
import { BLOCKED_CUSTOMER_MESSAGE, advanceReason, customerRiskView } from "@/lib/customer-risk";
import { json, readJson, textField, toErrorResponse } from "@/lib/http";
import { normalizeBdPhone } from "@/lib/phone";
import { currentCheckoutLeadId, isDhakaAddress, requirePluginStore, reservePluginRiskCheck, storeActive } from "@/lib/plugin";
import { otpApplies, recentlyVerified } from "@/lib/order-otp";
import { evaluateOrderRisk } from "@/lib/risk-engine";

/**
 * Checkout check from the WordPress plugin. Answers allow, advance (ask for a bKash/Nagad advance)
 * or block. Whenever we can't decide (bad phone, inactive shop, limit reached) the answer is allow,
 * so SalesRescue never costs a shop an order.
 */
export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request);
    const store = await requirePluginStore(request, body);
    const allow = (reason: string) => json({ ok: true, decision: "allow", reason });

    const phone = normalizeBdPhone(textField(body.phone, 40));
    if (!phone.ok) return allow("phone");
    if (!storeActive(store)) return allow("inactive");
    if (!(await reservePluginRiskCheck(store.id))) return allow("limit");

    const isDhaka = isDhakaAddress(textField(body.state, 40), textField(body.city, 80), textField(body.address, 300));
    const risk = await evaluateOrderRisk({
      store,
      phoneNormalized: phone.phone,
      isDhaka,
      excludeLeadId: await currentCheckoutLeadId(store.id, phone.phone),
      orderTotal: Number.isFinite(Number(body.total)) ? Math.round(Number(body.total)) : null,
    });
    const view = customerRiskView(store, risk);
    if (!view.ok) {
      return json({ ok: true, decision: "block", message: BLOCKED_CUSTOMER_MESSAGE, riskLevel: "blocked" });
    }
    const advance = view.codDecision === "partial_cod" && view.needsTrx;
    // Same rule as the order page: a risky number not paying an advance confirms it with an SMS code.
    const otpRequired = !advance && otpApplies(store, risk) && !(await recentlyVerified(store.id, phone.phone));
    return json({
      ok: true,
      decision: advance ? "advance" : "allow",
      reason: advance ? "risk" : "ok",
      message: view.message,
      advanceText: advance ? advanceReason(view.advanceRequired, Boolean(view.fullPrepay)) : "",
      riskLevel: view.riskLevel,
      riskScore: view.riskScore,
      advanceRequired: advance ? view.advanceRequired : 0,
      fullPrepay: advance && Boolean(view.fullPrepay),
      duplicateWarning: view.duplicateWarning,
      bkashNumber: view.bkashNumber,
      nagadNumber: view.nagadNumber,
      payMode: view.payMode,
      isDhaka,
      otpRequired,
      courier: view.courier,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
