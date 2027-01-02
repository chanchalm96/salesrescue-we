import type { WaTemplate } from "@/lib/wa-templates";

export type SessionStore = {
  id: string;
  name: string;
  slug: string;
  email: string;
  ownerName: string;
  phone: string | null;
  platform: string;
  apiKey: string;
  /** True while the super admin is viewing this dashboard through "Login as shop". */
  impersonating?: boolean;
  courierLive: boolean;
  partialCodEnabled: boolean;
  dhakaAdvance: number;
  outsideDhakaAdvance: number;
  riskThreshold: number;
  avgReturnCost: number;
  /** The WordPress plugin is connected, so orders can be created in WooCommerce. */
  wooOrders?: boolean;
  /** Where "make the order on my site" goes: WooCommerce (plugin) or Shopify. */
  siteOrders?: "woo" | "shopify" | null;
  autoWcOrder?: boolean;
  wcOrderOnSave?: boolean;
  alsoFacebook?: boolean;
  platforms?: string[];
  /** A courier account (Steadfast) is connected, so leads can be booked from the panel. */
  courierBooking?: string | null;
  access: StoreAccessView;
  /** "member" when a moderator is logged in: they see only orders and the risk check. */
  role?: "owner" | "member";
  memberName?: string | null;
};

export type StoreAccessView = {
  state: "active" | "grace" | "locked" | "suspended";
  paidUntil: string | null;
  daysLeft: number | null;
  graceDaysLeft: number | null;
  trial?: boolean;
  planName?: string | null;
};

export type PublicStore = {
  name: string;
  slug: string;
  partialCodEnabled: boolean;
  riskThreshold: number;
  dhakaAdvance: number;
  outsideDhakaAdvance: number;
  bkashNumber: string | null;
  nagadNumber: string | null;
  payMode?: "send_money" | "payment";
};

export type LeadView = {
  id: string;
  /** Set by the leads list API: the address has no thana or area yet. */
  addressIncomplete?: boolean;
  source: string | null;
  customerName: string | null;
  phoneRaw: string | null;
  phoneNormalized: string | null;
  address: string | null;
  district?: string | null;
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
  externalStatus?: string | null;
  externalOrderId?: string | null;
  callStatus: string;
  callNote: string | null;
  calledAt: string | null;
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
  wcOrderError?: string | null;
  courierProvider?: string | null;
  courierConsignmentId?: string | null;
  courierTrackingCode?: string | null;
  trackToken?: string | null;
  courierStatus?: string | null;
  courierReturnStatus?: string | null;
  courierCod?: number | null;
  courierCharge?: number | null;
  supplierCost?: number | null;
  otpVerified?: boolean;
  fromVpn?: boolean;
  hasIp?: boolean;
  buyerReply?: string | null;
  buyerReplyNote?: string | null;
  buyerReplyAt?: string | null;
  courierError?: string | null;
};

export type OverviewStats = {
  leads: number;
  incomplete: number;
  recovered: number;
  recoveredValue: number;
  ordered: number;
  highRisk: number;
  riskPending: number;
  smsSent: number;
};

export type DailyActivityPoint = {
  label: string;
  date: string;
  count: number;
  isToday: boolean;
};

export type Funnel30d = {
  totalLeads: number;
  contactedOrSms: number;
  recovered: number;
  ordered: number;
  blocked: number;
};

export type PeakHours = {
  days: string[];
  buckets: string[];
  grid: number[][];
};

export type StoreHealth = {
  partialCodEnabled: boolean;
  courierLive: boolean;
  smsConfigured: boolean;
  telegramConfigured: boolean;
  paymentNumberSet: boolean;
};

export type StoreSettings = {
  name: string;
  slug: string;
  ownerName: string;
  email: string;
  phone: string | null;
  platform: string;
  partialCodEnabled: boolean;
  riskThreshold: number;
  dhakaAdvance: number;
  outsideDhakaAdvance: number;
  redThreshold: number;
  redAction: "advance" | "full" | "block";
  otpRisky?: boolean;
  vpnCheck?: boolean;
  payMode?: "send_money" | "payment";
  duplicateWindowMinutes?: number;
  confirmSms?: boolean;
  bkashNumber: string;
  nagadNumber: string;
  smsProvider: string;
  smsApiKey: string;
  smsSenderId: string;
  smsDelayMinutes: number;
  smsTemplateBn: string;
  courierApiProvider: string;
  courierApiKey: string;
  telegramBotToken: string;
  telegramChatId: string;
  avgReturnCost: number;
  followupEnabled: boolean;
  followupMinCart: number;
  followupDelayHours: number;
  followupTemplateBn: string;
  checkoutUrl: string;
  checkoutAlertOpen: boolean;
  checkoutCheckedAt: string | null;
  checkoutLastError: string;
  waTemplates: WaTemplate[];
  waTemplatesCustom?: boolean;
  reviewLink: string;
  allowedDomains: string;
};

export type BlacklistEntry = {
  id: string;
  phoneNormalized: string;
  reason: string | null;
  createdAt: string;
};

export type CustomerRisk = {
  ok: boolean;
  code?: string;
  message?: string;
  codDecision?: "full_cod" | "partial_cod" | "blocked";
  advanceRequired?: number;
  fullPrepay?: boolean;
  duplicateWarning?: boolean;
  needsTrx?: boolean;
  bkashNumber?: string | null;
  nagadNumber?: string | null;
  courier?: {
    source: string;
    successRatio: number | null;
    totalOrders: number;
    label: string;
  };
};

export type LossBreakdown = {
  abandonedCount: number;
  abandonedValue: number;
  abandonedUnpriced: number;
  recoveredValue: number;
  duplicateCount: number;
  /** Leads the shop marked fake after calling. */
  fakeCount?: number;
  blockedCount: number;
  highRiskCodCount: number;
  avgReturnCost: number;
};
