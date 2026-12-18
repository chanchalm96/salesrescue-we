export type LeadStatus = "পেন্ডিং" | "SMS পাঠানো হয়েছে" | "উদ্ধার হয়েছে";
export type LeadSource = "Facebook Form" | "WooCommerce" | "Shopify";
export type LeadFilter = "সবগুলো" | "পেন্ডিং" | "উদ্ধার হয়েছে";

export type Lead = {
  id: string;
  name: string;
  phone: string;
  source: LeadSource;
  cart: number;
  minutesAgo: number;
  status: LeadStatus;
};
