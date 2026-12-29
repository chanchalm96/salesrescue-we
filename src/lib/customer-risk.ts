import type { RiskEvaluation } from "@/lib/risk-engine";
import { UNVERIFIED_LABEL } from "@/lib/courier";
import type { StoreRecord } from "@/lib/stores";

export const BLOCKED_CUSTOMER_MESSAGE =
  "দুঃখিত, এই নম্বরে অনলাইনে অর্ডার নেওয়া যাচ্ছে না। অর্ডার করতে আমাদের সাথে সরাসরি যোগাযোগ করুন।";

/**
 * Why an advance is asked, in words a real buyer won't take as an insult: no ratio number (that would
 * show anyone's history to whoever types their number) and no hint to try another number.
 */
export function advanceReason(amount: number, fullPrepay: boolean): string {
  return fullPrepay
    ? `এই নম্বরে আগের অনেক পার্সেল ডেলিভারি নেওয়া হয়নি, তাই অর্ডারটি নিশ্চিত করতে পুরো ৳${amount} অগ্রিম নিচ্ছি।`
    : `এই নম্বরে আগের কিছু পার্সেল ডেলিভারি নেওয়া হয়নি, তাই অর্ডারটি নিশ্চিত করতে ডেলিভারি চার্জ ৳${amount} অগ্রিম নিচ্ছি। এই টাকা মোট দাম থেকে বাদ যাবে, বাকিটা পণ্য হাতে পেয়ে দেবেন।`;
}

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
    message = advanceReason(risk.advanceRequired, Boolean(risk.fullPrepay));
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
    payMode: store.payMode,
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

/**
 * What a buyer's browser may see. The courier ratio and score stay with the shop: anyone can type
 * any number on an order page, so showing them would expose other people's delivery history.
 */
export function buyerRiskView<T extends { courier?: unknown; riskScore?: unknown }>(view: T): Omit<T, "courier" | "riskScore"> {
  const { courier, riskScore, ...rest } = view;
  void courier;
  void riskScore;
  return rest;
}
