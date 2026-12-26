import type { RiskEvaluation } from "@/lib/risk-engine";
import { UNVERIFIED_LABEL } from "@/lib/courier";
import type { StoreRecord } from "@/lib/stores";

export const BLOCKED_CUSTOMER_MESSAGE =
  "দুঃখিত, এই নম্বরে এই মুহূর্তে অর্ডার নেওয়া যাচ্ছে না। অন্য নম্বর দিয়ে চেষ্টা করুন।";

export function customerRiskView(store: StoreRecord, risk: RiskEvaluation) {
  if (risk.blacklisted || risk.codDecision === "blocked") {
    return {
      ok: false as const,
      code: "blocked" as const,
      message: BLOCKED_CUSTOMER_MESSAGE,
    };
  }
  const live = risk.courier.source === "bdcourier";
  const needsTrx = risk.codDecision === "partial_cod" && Boolean(store.bkashNumber || store.nagadNumber);
  let message = "এই নম্বরে সম্পূর্ণ ক্যাশ অন ডেলিভারি (COD) প্রযোজ্য।";
  if (risk.codDecision === "partial_cod") {
    message = risk.fullPrepay
      ? `এই অর্ডার কনফার্ম করতে পুরো ৳${risk.advanceRequired} অগ্রিম দিতে হবে।`
      : `এই অর্ডার কনফার্ম করতে ডেলিভারি অগ্রিম ৳${risk.advanceRequired} লাগবে।`;
  }
  if (risk.duplicateWarning) {
    message = `${message} এই নম্বর থেকে কিছুক্ষণ আগে আরেকটি লিড এসেছে।`;
  }
  return {
    ok: true as const,
    codDecision: risk.codDecision,
    riskLevel: risk.riskLevel,
    riskScore: risk.riskScore,
    advanceRequired: risk.advanceRequired,
    fullPrepay: Boolean(risk.fullPrepay),
    duplicateWarning: risk.duplicateWarning,
    needsTrx,
    bkashNumber: store.bkashNumber,
    nagadNumber: store.nagadNumber,
    message,
    courier: {
      source: risk.courier.source,
      successRatio: risk.courier.successRatio,
      totalOrders: risk.courier.totalOrders,
      deliveredOrders: risk.courier.deliveredOrders,
      cancelledOrders: risk.courier.cancelledOrders,
      label: live ? risk.courier.label : UNVERIFIED_LABEL,
      providerBreakdown: live ? risk.courier.providerBreakdown : risk.courier.source === "store_history" ? risk.courier.providerBreakdown : {},
    },
  };
}
