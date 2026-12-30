import { tr } from "./prefs";

const trBase = tr;
/** Lead shape from /api/dashboard/leads, and a small cache so the detail screen opens instantly. */
export type Lead = {
  id: string;
  source: string | null;
  customerName: string | null;
  phoneRaw: string | null;
  phoneNormalized: string | null;
  address: string | null;
  /** Server flag: no thana or area yet, ask on the call (absent on older servers). */
  addressIncomplete?: boolean;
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
  /** How many times the shop called this buyer. */
  callTries?: number;
  callbackAt: string | null;
  attemptCount: number;
  /** The team member this order is given to, if any. */
  assignedMemberId?: string | null;
  priorOrders: number;
  createdAt: string;
  cartItems?: { productId: number; variationId: number; qty: number; name: string; price: number }[];
  shippingCost?: number;
  wcOrderState?: string | null;
  wcOrderNumber?: string | null;
  externalOrderId?: string | null;
  wcOrderError?: string | null;
  courierProvider?: string | null;
  courierConsignmentId?: string | null;
  courierTrackingCode?: string | null;
  courierStatus?: string | null;
  courierReturnStatus?: string | null;
  courierCod?: number | null;
  courierCharge?: number | null;
  supplierCost?: number | null;
  courierError?: string | null;
  otpVerified?: boolean;
  fromVpn?: boolean;
  buyerReply?: string | null;
  buyerReplyNote?: string | null;
  district?: string | null;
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

/** A label table that answers in the owner's language each time it is read. */
function labels(table: Record<string, [string, string]>): Record<string, string> {
  return new Proxy({} as Record<string, string>, {
    get(_t, key) {
      const row = table[String(key)];
      return row ? tr(row[0], row[1]) : undefined;
    },
    has(_t, key) {
      return String(key) in table;
    },
  });
}

export const SOURCE_LABEL = labels({
  manual: ["ম্যানুয়াল", "Manual"],
  paste: ["মেসেজ থেকে", "From message"],
  messenger: ["Messenger", "Messenger"],
  whatsapp: ["WhatsApp", "WhatsApp"],
  woocommerce: ["WooCommerce", "WooCommerce"],
  shopify: ["Shopify", "Shopify"],
  snippet: ["ওয়েবসাইট", "Website"],
  facebook: ["ফেসবুক", "Facebook"],
  order: ["ফেসবুক", "Facebook"],
  webhook: ["ওয়েবহুক", "Webhook"],
  test: ["টেস্ট", "Test"],
  landing: ["ল্যান্ডিং পেজ", "Landing page"],
});

export const STATUS_LABEL = labels({
  incomplete: ["অসম্পূর্ণ", "Incomplete"],
  recovered: ["রিকভার হয়েছে", "Recovered"],
  ordered: ["অর্ডার হয়েছে", "Ordered"],
  blocked: ["ব্লক", "Blocked"],
  closed: ["বন্ধ", "Closed"],
});

export const CALL_LABEL = labels({
  pending: ["কল বাকি", "To call"],
  no_answer: ["ধরেনি", "No answer"],
  callback: ["পরে কল", "Call back"],
  confirmed: ["কনফার্ম", "Confirmed"],
  fake: ["ফেক", "Fake"],
});

export function courierName(provider: string | null | undefined): string {
  return provider === "pathao" ? "Pathao" : provider === "carrybee" ? "Carrybee" : "Steadfast";
}

export function courierTrackUrl(code: string, provider: string | null | undefined): string {
  if (provider === "pathao") return `https://merchant.pathao.com/tracking?consignment_id=${encodeURIComponent(code)}`;
  if (provider === "carrybee") return `https://carrybee.com/track?id=${encodeURIComponent(code)}`;
  return `https://steadfast.com.bd/t/${encodeURIComponent(code)}`;
}

export function courierLabel(
  status: string | null | undefined,
  provider?: string | null,
  returnStatus?: string | null,
): { text: string; tone: "green" | "amber" | "red" | "blue" } {
  const c = courierName(provider);
  const tr = (bn: string, en: string) => trBase(bn.replace(/^Steadfast/, c), en.replace(/Steadfast/, c));
  // Steadfast tells how far a returned parcel has got on its way back to the shop.
  if ((status === "cancelled" || status === "partial_delivered") && returnStatus?.includes("_return_")) {
    const partly = status === "partial_delivered";
    if (returnStatus.endsWith("_return_received")) {
      return partly
        ? { text: tr("আংশিক ডেলিভারি, বাকিটা ফেরত পেয়েছেন", "Partly delivered, rest is back"), tone: "amber" }
        : { text: tr("পার্সেল ফেরত পৌঁছেছে", "Parcel is back"), tone: "red" };
    }
    if (partly) return { text: tr("আংশিক ডেলিভারি, বাকিটা ফেরত আসছে", "Partly delivered, rest coming back"), tone: "amber" };
    if (returnStatus.endsWith("_return_rider_assigned")) return { text: tr("রাইডার ফেরত আনছে", "Rider bringing it back"), tone: "red" };
    return { text: tr("ফেরতের জন্য তৈরি হচ্ছে", "Being readied for return"), tone: "red" };
  }
  switch (status) {
    case "sent_elsewhere":
      return { text: tr("আগেই কুরিয়ারে পাঠানো", "Already sent to courier"), tone: "blue" };
    case "in_review":
      return { text: tr("Steadfast: রিভিউতে", "Steadfast: in review"), tone: "blue" };
    case "pending":
      return { text: tr("Steadfast: পথে আছে", "Steadfast: on the way"), tone: "blue" };
    case "hold":
      return { text: tr("Steadfast: হোল্ডে", "Steadfast: on hold"), tone: "amber" };
    case "delivered_approval_pending":
    case "delivered":
      return { text: tr("Steadfast: ডেলিভারি হয়েছে", "Steadfast: delivered"), tone: "green" };
    case "partial_delivered_approval_pending":
    case "partial_delivered":
      return { text: tr("Steadfast: আংশিক ডেলিভারি", "Steadfast: partly delivered"), tone: "amber" };
    case "unknown_approval_pending":
    case "unknown":
      return { text: tr("ডেলিভারি হয়নি, কল করুন", "Not delivered, call them"), tone: "amber" };
    case "cancelled_approval_pending":
      return { text: tr("ফেরত আসছে, কল করুন", "Coming back, call them"), tone: "red" };
    case "cancelled":
      return { text: tr("ফেরত/বাতিল", "Returned/cancelled"), tone: "red" };
    case "exceptional":
      return { text: tr("হারিয়েছে বা নষ্ট, সাপোর্টে কথা বলুন", "Lost or damaged, contact support"), tone: "red" };
    default:
      return { text: tr("Steadfast-এ পাঠানো", "Sent to Steadfast"), tone: "blue" };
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

// Incomplete-order count for the Orders tab badge (same number as the web panel's Leads badge).
let incompleteCount = 0;
const badgeListeners = new Set<(n: number) => void>();

export function setIncompleteCount(n: number): void {
  if (n === incompleteCount) return;
  incompleteCount = n;
  for (const fn of badgeListeners) fn(n);
}

export function onIncompleteCount(fn: (n: number) => void): () => void {
  badgeListeners.add(fn);
  fn(incompleteCount);
  return () => badgeListeners.delete(fn);
}
