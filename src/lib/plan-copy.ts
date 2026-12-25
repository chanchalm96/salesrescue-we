/** Plan wording shared by the homepage, the shop's billing tab and the Super Admin plan form. */

export type PlanFeatureKey = "followup" | "checkout_monitor" | "loss_report" | "telegram_reports" | "campaigns" | "team" | "custom_domain" | "multi_shop" | "fb_capi";

export const FEATURE_LABELS: Record<PlanFeatureKey, { bn: string; en: string }> = {
  followup: { bn: "২-ধাপের স্মার্ট ফলো-আপ SMS", en: "Two-step smart follow-up SMS" },
  loss_report: { bn: "লস রিপোর্ট (কোথায় টাকা হারাচ্ছেন)", en: "Loss report (where money leaks)" },
  checkout_monitor: { bn: "চেকআউট ডাউন অ্যালার্ট", en: "Checkout-down alert" },
  telegram_reports: { bn: "সাপ্তাহিক Telegram রিপোর্ট", en: "Weekly Telegram report" },
  campaigns: { bn: "পুরনো কাস্টমার ফেরানো ও রিভিউ SMS", en: "Win-back and review SMS campaigns" },
  team: { bn: "টিম: মডারেটর অ্যাকাউন্ট, অর্ডার ভাগ ও কাজের হিসাব", en: "Team: moderator logins, order sharing and work report" },
  custom_domain: { bn: "ল্যান্ডিং পেজ নিজের ডোমেইনে (তালাসহ)", en: "Landing pages on your own domain (with https)" },
  multi_shop: { bn: "একাধিক দোকান এক লগইনে", en: "Several shops under one login" },
  fb_capi: { bn: "Facebook-এ শুধু ডেলিভারি হওয়া অর্ডার Purchase হিসেবে যায় (CAPI)", en: "Only delivered orders go to Facebook as Purchase (CAPI)" },
};

export const FEATURE_ORDER: PlanFeatureKey[] = ["followup", "loss_report", "campaigns", "team", "custom_domain", "multi_shop", "fb_capi", "checkout_monitor", "telegram_reports"];

export type PlanSummary = {
  leadLimit: number | null;
  courierChecksDay: number;
  features: string[];
};

/** Formats a number the way the page's language reads it. */
function num(value: number, bn: boolean): string {
  return value.toLocaleString(bn ? "bn-BD" : "en-US");
}

export function leadLimitText(plan: Pick<PlanSummary, "leadLimit">, bn: boolean, trial = false): string {
  if (plan.leadLimit === null) return bn ? "আনলিমিটেড লিড" : "Unlimited leads";
  if (trial) return bn ? `ট্রায়ালে ${num(plan.leadLimit, bn)}টি লিড` : `${num(plan.leadLimit, bn)} leads in the trial`;
  return bn ? `মাসে ${num(plan.leadLimit, bn)}টি লিড` : `${num(plan.leadLimit, bn)} leads a month`;
}

export function courierLimitText(plan: Pick<PlanSummary, "courierChecksDay">, bn: boolean): string {
  return bn
    ? `দিনে ${num(plan.courierChecksDay, bn)}টি কুরিয়ার রিস্ক চেক`
    : `${num(plan.courierChecksDay, bn)} courier risk checks a day`;
}

/**
 * The plans as the homepage shows them. They mirror the plans created in the database; if a price
 * or limit is changed from Super Admin, change it here too.
 */
export const HOMEPAGE_PLANS: Array<
  PlanSummary & { key: string; nameBn: string; nameEn: string; price: number; taglineBn: string; taglineEn: string; popular?: boolean; extraBn?: string; extraEn?: string }
> = [
  {
    key: "mini",
    nameBn: "মিনি",
    nameEn: "Mini",
    price: 490,
    taglineBn: "দিনে ১০টার কম অর্ডারের দোকানের জন্য",
    taglineEn: "For shops with under 10 orders a day",
    leadLimit: 300,
    courierChecksDay: 20,
    features: ["followup"],
  },
  {
    key: "starter",
    nameBn: "স্টার্টার",
    nameEn: "Starter",
    price: 990,
    taglineBn: "নতুন ও ছোট দোকানের জন্য",
    taglineEn: "For new and small shops",
    leadLimit: 500,
    courierChecksDay: 40,
    features: ["followup", "loss_report", "telegram_reports"],
  },
  {
    key: "growth",
    nameBn: "গ্রোথ",
    nameEn: "Growth",
    price: 1990,
    taglineBn: "দিনে ২০–১০০ অর্ডারের দোকানের জন্য",
    taglineEn: "For shops with 20–100 orders a day",
    popular: true,
    leadLimit: 1500,
    courierChecksDay: 100,
    features: ["followup", "loss_report", "campaigns", "team", "custom_domain", "fb_capi", "checkout_monitor", "telegram_reports"],
  },
  {
    key: "pro",
    nameBn: "প্রো",
    nameEn: "Pro",
    price: 4990,
    taglineBn: "বড় দোকান ও একাধিক পেজের জন্য",
    taglineEn: "For big shops and several pages",
    leadLimit: null,
    courierChecksDay: 500,
    features: ["followup", "loss_report", "campaigns", "team", "custom_domain", "multi_shop", "fb_capi", "checkout_monitor", "telegram_reports"],
    extraBn: "অগ্রাধিকার সাপোর্ট ও সেটআপে সাহায্য",
    extraEn: "Priority support and setup help",
  },
];

/** The free trial every self sign-up gets. */
export const TRIAL_SUMMARY: PlanSummary = {
  leadLimit: 100,
  courierChecksDay: 10,
  features: ["followup", "loss_report", "campaigns", "team", "custom_domain", "multi_shop", "fb_capi", "checkout_monitor", "telegram_reports"],
};
