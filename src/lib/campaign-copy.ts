/** Campaign kinds and their default SMS text. Safe to import on the client. */

export const CAMPAIGN_KINDS = ["winback", "review"] as const;
export type CampaignKind = (typeof CAMPAIGN_KINDS)[number];

export const CAMPAIGN_MESSAGE_MAX = 320;

/** SMS goes out from the server; WhatsApp and Messenger are sent by hand, one tap per customer. */
export const CAMPAIGN_CHANNELS = ["sms", "whatsapp", "messenger"] as const;
export type CampaignChannel = (typeof CAMPAIGN_CHANNELS)[number];
export const CAMPAIGN_MAX_RECIPIENTS = 200;

export const DEFAULT_CAMPAIGN_MESSAGES: Record<CampaignKind, string> = {
  winback: "{name}, {store}-এ নতুন কালেকশন এসেছে। আবার অর্ডার করতে আমাদের পেজে মেসেজ দিন।",
  review: "{name}, {store} থেকে কেনা পণ্যটি কেমন লাগল? ১ মিনিটে রিভিউ দিন: {link}",
};

/** Days back to look for customers, and the cool-off before the same person gets the same kind again. */
export const CAMPAIGN_RULES: Record<CampaignKind, { minDays: number; maxDays: number; defaultDays: number; coolOffDays: number; minAgeDays: number }> = {
  winback: { minDays: 30, maxDays: 365, defaultDays: 90, coolOffDays: 30, minAgeDays: 7 },
  review: { minDays: 5, maxDays: 30, defaultDays: 10, coolOffDays: 365, minAgeDays: 3 },
};

export function renderCampaignMessage(template: string, vars: { name?: string | null; store: string; link?: string | null }): string {
  return template
    .replaceAll("{name}", vars.name?.trim() || "প্রিয় গ্রাহক")
    .replaceAll("{store}", vars.store || "আমাদের স্টোর")
    .replaceAll("{link}", vars.link || "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}
