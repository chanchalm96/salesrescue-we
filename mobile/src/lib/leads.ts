/** Lead shape from /api/dashboard/leads, and a small cache so the detail screen opens instantly. */
export type Lead = {
  id: string;
  source: string | null;
  customerName: string | null;
  phoneRaw: string | null;
  phoneNormalized: string | null;
  address: string | null;
  isDhaka: boolean;
  productSummary: string | null;
  cartValue: number;
  status: string;
  riskScore: number;
  riskLevel: string;
  courierSummary: Record<string, unknown>;
  codDecision: string;
  advanceRequired: number;
  advanceTrxId: string | null;
  smsStatus: string;
  callStatus: string;
  callNote: string | null;
  calledAt: string | null;
  callbackAt: string | null;
  attemptCount: number;
  priorOrders: number;
  createdAt: string;
  cartItems?: { productId: number; variationId: number; qty: number; name: string; price: number }[];
  shippingCost?: number;
  wcOrderState?: string | null;
  wcOrderNumber?: string | null;
  wcOrderError?: string | null;
  courierProvider?: string | null;
  courierConsignmentId?: string | null;
  courierTrackingCode?: string | null;
  courierStatus?: string | null;
  courierCod?: number | null;
  courierError?: string | null;
  otpVerified?: boolean;
};

const cache = new Map<string, Lead>();
const listeners = new Set<(lead: Lead) => void>();

export function rememberLeads(leads: Lead[]) {
  for (const lead of leads) cache.set(lead.id, lead);
}

export function cachedLead(id: string): Lead | undefined {
  return cache.get(id);
}

/** Called after an edit so the list and the detail screen agree. */
export function updateCachedLead(lead: Lead) {
  cache.set(lead.id, lead);
  for (const fn of listeners) fn(lead);
}

export function onLeadUpdate(fn: (lead: Lead) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function ratioOf(lead: Lead): number | null {
  const value = lead.courierSummary?.successRatio;
  return typeof value === "number" ? value : null;
}

export function whatsappNumber(phone: string | null | undefined): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.startsWith("880")) return digits;
  if (digits.startsWith("0")) return "88" + digits;
  return digits;
}

/** What the rider collects: products + delivery − advance already paid (same rule as the web panel). */
export function leadCod(lead: Lead): number {
  const items = lead.cartItems ?? [];
  const itemsTotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const total = itemsTotal > 0 ? itemsTotal + (lead.shippingCost ?? 0) : lead.cartValue;
  const advance = lead.advanceTrxId && lead.advanceRequired > 0 ? lead.advanceRequired : 0;
  return Math.max(0, Math.round(total - advance));
}

export const SOURCE_LABEL: Record<string, string> = {
  manual: "ম্যানুয়াল",
  paste: "মেসেজ থেকে",
  messenger: "Messenger",
  woocommerce: "WooCommerce",
  shopify: "Shopify",
  snippet: "ওয়েবসাইট",
  facebook: "ফেসবুক",
  order: "ফেসবুক",
  webhook: "ওয়েবহুক",
  test: "টেস্ট",
};

export const STATUS_LABEL: Record<string, string> = {
  incomplete: "অসম্পূর্ণ",
  recovered: "রিকভার হয়েছে",
  ordered: "অর্ডার হয়েছে",
  blocked: "ব্লক",
  closed: "বন্ধ",
};

export const CALL_LABEL: Record<string, string> = {
  pending: "কল বাকি",
  no_answer: "ধরেনি",
  callback: "পরে কল",
  confirmed: "কনফার্ম",
  fake: "ফেক",
};

export function courierLabel(status: string | null | undefined): { text: string; tone: "green" | "amber" | "red" | "blue" } {
  switch (status) {
    case "sent_elsewhere":
      return { text: "আগেই কুরিয়ারে পাঠানো", tone: "blue" };
    case "in_review":
      return { text: "Steadfast: রিভিউতে", tone: "blue" };
    case "pending":
      return { text: "Steadfast: পথে আছে", tone: "blue" };
    case "hold":
      return { text: "Steadfast: হোল্ডে", tone: "amber" };
    case "delivered_approval_pending":
    case "delivered":
      return { text: "Steadfast: ডেলিভারি হয়েছে", tone: "green" };
    case "partial_delivered_approval_pending":
    case "partial_delivered":
      return { text: "Steadfast: আংশিক ডেলিভারি", tone: "amber" };
    case "unknown_approval_pending":
    case "unknown":
      return { text: "ডেলিভারি হয়নি, কল করুন", tone: "amber" };
    case "cancelled_approval_pending":
      return { text: "ফেরত আসছে, কল করুন", tone: "red" };
    case "cancelled":
      return { text: "ফেরত/বাতিল", tone: "red" };
    default:
      return { text: "Steadfast-এ পাঠানো", tone: "blue" };
  }
}

const newLeadListeners = new Set<() => void>();
/** Lets open lists reload when live alerts see new leads. */
export function onNewLeads(fn: () => void): () => void {
  newLeadListeners.add(fn);
  return () => newLeadListeners.delete(fn);
}
export function announceNewLeads() {
  for (const fn of newLeadListeners) fn();
}
