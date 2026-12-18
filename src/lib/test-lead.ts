/** Valid BD mobile used only when a store owner explicitly sends a test lead. */
export const TEST_LEAD_PHONE = "01700000000";

export const TEST_LEAD_NAME = {
  bn: "টেস্ট লিড (SalesRescue)",
  en: "Test Lead (SalesRescue)",
} as const;

export const TEST_LEAD_PRODUCT = {
  bn: "কানেকশন টেস্ট",
  en: "Connection test",
} as const;

export type TestLeadLocale = keyof typeof TEST_LEAD_NAME;
