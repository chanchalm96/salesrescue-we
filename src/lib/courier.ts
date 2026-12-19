export const UNVERIFIED_LABEL = "স্টোর হিস্ট্রি / আনভেরিফায়েড";

export const BUILTIN_COURIER_DAILY_LIMIT = 10;
export const PUBLIC_FRAUD_DAILY_LIMIT = 5;

export const BUILTIN_LIMIT_NOTICE =
  "আজকের বিল্ট-ইন কুরিয়ার চেক শেষ। আরও চেকের জন্য প্যাকেজ আপগ্রেড করুন, অথবা Settings-এ নিজের BD Courier API কী বসান।";

export const PUBLIC_FRAUD_SETUP_ERROR = "ফ্রড চেকার এখন সেটআপ করা হচ্ছে। একটু পর আবার চেষ্টা করুন।";

export const PUBLIC_FRAUD_LIMIT_ERROR =
  "আজকের ৫টি ফ্রি চেক শেষ হয়ে গেছে। আনলিমিটেড চেক ও অটো ফেক-অর্ডার প্রটেকশনের জন্য ফ্রি অ্যাকাউন্ট খুলুন।";

export type CourierAccessMode = "byok" | "builtin" | "none";

export type CourierPlan = {
  mode: CourierAccessMode;
  limit: number;
  remaining: number | null;
};

export type ProviderStat = {
  total: number;
  delivered: number;
  cancelled: number;
  ratio: number | null;
  name?: string;
  /** Parcel count given only as a range, such as "10+" (SteadFast now reports this way). */
  range?: string;
  /** The courier sent a success rate but no parcel counts, so it isn't added to the totals. */
  ratioOnly?: boolean;
};

export type FraudReport = {
  id: string;
  name: string;
  details: string;
  createdAt: string;
  courierLogo: string | null;
  courierName: string | null;
};

export type CourierSummary = {
  source: "bdcourier" | "store_history" | "unverified";
  successRatio: number | null;
  totalOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  providerBreakdown: Record<string, ProviderStat>;
  label: string;
  note?: string;
  reports?: FraudReport[];
};

export type StoreHistoryCounts = {
  total: number;
  delivered: number;
  cancelled: number;
};

const SKIP_PROVIDER_KEYS = new Set([
  "summary",
  "status",
  "message",
  "data",
  "reports",
  "error",
  "ok",
  "success",
  "phone",
  "note",
  "cached",
  "courierData",
  "courier_data",
]);

/**
 * Own key wins only when the store explicitly saved BD Courier + a key.
 * Every other store uses the platform key when it is configured.
 */
export function courierAccessMode(
  provider: string,
  storeKey: string | null | undefined,
  platformKey: string | null | undefined,
): CourierAccessMode {
  if (provider === "bdcourier" && Boolean(storeKey?.trim())) return "byok";
  if (platformKey?.trim()) return "builtin";
  return "none";
}

export function remainingBuiltinChecks(used: number, limit: number = BUILTIN_COURIER_DAILY_LIMIT): number {
  const safe = Number.isFinite(used) ? Math.max(0, Math.floor(used)) : 0;
  return Math.max(0, limit - safe);
}

export function bdCourierAttempts(phone: string): Array<{ method: "POST" | "GET"; url: string; body?: string }> {
  const body = JSON.stringify({ phone });
  return [
    { method: "POST", url: "https://api.bdcourier.com/courier-check", body },
    { method: "POST", url: "https://bdcourier.com/api/courier-check", body },
    { method: "GET", url: `https://bdcourier.com/api/courier-check?phone=${encodeURIComponent(phone)}` },
  ];
}

function finiteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const cleaned = value.replace("%", "").replace(/,/g, "").trim();
    if (!cleaned) return null;
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function ratioFor(totalOrders: number, deliveredOrders: number, ratioRaw: number | null): number | null {
  if (totalOrders <= 0) return null;
  const ratio = ratioRaw === null ? (deliveredOrders / totalOrders) * 100 : ratioRaw;
  return Math.max(0, Math.min(100, Math.round(ratio)));
}

const RANGE_PATTERN = /^\s*\d+\s*(\+|-\s*\d+)\s*$/;

/** Finds a parcel range like "10+" or "5-10", from a range field or a non-numeric total. */
function readRange(row: Record<string, unknown>): string | undefined {
  const candidates = [
    row.parcel_range,
    row.parcelRange,
    row.range,
    row.total_parcel_range,
    row.total_range,
    row.total_parcel,
    row.total,
  ];
  for (const value of candidates) {
    if (typeof value === "string" && RANGE_PATTERN.test(value)) return value.replace(/\s+/g, "");
  }
  return undefined;
}

function readBucket(value: unknown): ProviderStat | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const total = finiteNumber(row.total_parcel ?? row.total ?? row.total_orders ?? row.totalOrders);
  const delivered = finiteNumber(
    row.success_parcel ?? row.success ?? row.delivered ?? row.successful ?? row.delivered_orders,
  );
  const cancelled = finiteNumber(
    row.cancelled_parcel ?? row.cancelled ?? row.cancel ?? row.returned ?? row.cancelled_orders,
  );
  const ratioRaw = finiteNumber(row.success_ratio ?? row.successRatio ?? row.ratio);
  if (total === null && delivered === null && cancelled === null && ratioRaw === null && !readRange(row)) return null;
  const totalOrders = Math.max(0, Math.round(total ?? 0));
  const deliveredOrders = Math.max(0, Math.round(delivered ?? 0));
  const cancelledOrders = Math.max(0, Math.round(cancelled ?? 0));
  const name = typeof row.name === "string" && row.name.trim() ? row.name.trim() : undefined;
  const range = readRange(row);
  const flaggedRateOnly = row.rate_only === true || row.rateOnly === true;
  const ratioOnly = totalOrders <= 0 && ratioRaw !== null && (flaggedRateOnly || Boolean(range) || ratioRaw > 0);
  return {
    total: totalOrders,
    delivered: deliveredOrders,
    cancelled: cancelledOrders,
    ratio: ratioOnly ? Math.max(0, Math.min(100, Math.round(ratioRaw ?? 0))) : ratioFor(totalOrders, deliveredOrders, ratioRaw),
    ...(name ? { name } : {}),
    ...(range ? { range } : {}),
    ...(ratioOnly ? { ratioOnly: true } : {}),
  };
}

function findSummaryBucket(payload: unknown): ProviderStat | null {
  if (!payload || typeof payload !== "object") return null;
  const root = payload as Record<string, unknown>;
  const direct = readBucket(root.summary);
  if (direct) return direct;
  const data = root.data ?? root.courierData ?? root.courier_data;
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const nested = data as Record<string, unknown>;
    return readBucket(nested.summary) ?? readBucket(nested);
  }
  return readBucket(root);
}

function collectProviders(payload: unknown): Record<string, ProviderStat> {
  const sources: Record<string, unknown>[] = [];
  if (payload && typeof payload === "object" && !Array.isArray(payload)) {
    const root = payload as Record<string, unknown>;
    sources.push(root);
    for (const key of ["data", "courierData", "courier_data"]) {
      const nested = root[key];
      if (nested && typeof nested === "object" && !Array.isArray(nested)) {
        sources.push(nested as Record<string, unknown>);
      }
    }
  }
  const breakdown: Record<string, ProviderStat> = {};
  for (const source of sources) {
    for (const [key, value] of Object.entries(source)) {
      if (SKIP_PROVIDER_KEYS.has(key)) continue;
      const bucket = readBucket(value);
      if (!bucket) continue;
      breakdown[key] = bucket;
    }
  }
  return breakdown;
}

function textValue(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function readReportList(value: unknown, into: FraudReport[]) {
  if (!Array.isArray(value)) return;
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    const id = textValue(row.id);
    const name = textValue(row.name);
    const details = textValue(row.details);
    const createdAt = textValue(row.created_at ?? row.createdAt);
    const courierName = textValue(row.courierName ?? row.courier_name);
    const courierLogo = textValue(row.courierLogo ?? row.courier_logo);
    if (!id && !name && !details) continue;
    into.push({
      id,
      name,
      details,
      createdAt,
      courierLogo: courierLogo || null,
      courierName: courierName || null,
    });
  }
}

function readReports(payload: unknown): FraudReport[] {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return [];
  const root = payload as Record<string, unknown>;
  const reports: FraudReport[] = [];
  readReportList(root.reports, reports);
  const data = root.data;
  if (data && typeof data === "object" && !Array.isArray(data)) {
    readReportList((data as Record<string, unknown>).reports, reports);
  }
  return reports;
}

function fraudReportNote(count: number): string | undefined {
  if (count <= 0) return undefined;
  return `এই নম্বরে মার্চেন্টরা ${count}টি ফ্রড রিপোর্ট দিয়েছেন।`;
}

export function parseBdCourierPayload(payload: unknown): CourierSummary | null {
  const providers = collectProviders(payload);
  const summary = findSummaryBucket(payload);
  const reports = readReports(payload);
  const providerList = Object.values(providers);
  const totalFromProviders = providerList.reduce((sum, item) => sum + item.total, 0);
  const deliveredFromProviders = providerList.reduce((sum, item) => sum + item.delivered, 0);
  const cancelledFromProviders = providerList.reduce((sum, item) => sum + item.cancelled, 0);
  const totalOrders = summary?.total ?? totalFromProviders;
  const deliveredOrders = summary?.delivered ?? deliveredFromProviders;
  const cancelledOrders = summary?.cancelled ?? cancelledFromProviders;
  if (!summary && providerList.length === 0 && reports.length === 0) return null;
  const ratioOnly = providerList.filter((item) => item.ratioOnly && item.ratio !== null);
  // With no exact counts at all, fall back to the rate a courier did share (e.g. SteadFast "10+, 100%").
  const successRatio =
    totalOrders > 0
      ? (summary?.ratio ?? Math.round((deliveredOrders / totalOrders) * 100))
      : ratioOnly.length > 0
        ? Math.round(ratioOnly.reduce((sum, item) => sum + (item.ratio ?? 0), 0) / ratioOnly.length)
        : null;
  const note = fraudReportNote(reports.length);
  return {
    source: "bdcourier",
    successRatio,
    totalOrders,
    deliveredOrders,
    cancelledOrders,
    providerBreakdown: providers,
    label:
      successRatio === null
        ? "কুরিয়ার API — কোনো রেশিও পাওয়া যায়নি"
        : `লাইভ কুরিয়ার রেশিও ${successRatio}%`,
    ...(note ? { note } : {}),
    ...(reports.length > 0 ? { reports } : {}),
  };
}

export function summaryFromStoreHistory(counts: StoreHistoryCounts): CourierSummary {
  if (counts.total <= 0) {
    return {
      source: "unverified",
      successRatio: null,
      totalOrders: 0,
      deliveredOrders: 0,
      cancelledOrders: 0,
      providerBreakdown: {},
      label: UNVERIFIED_LABEL,
    };
  }
  const successRatio = Math.round((counts.delivered / counts.total) * 100);
  return {
    source: "store_history",
    successRatio,
    totalOrders: counts.total,
    deliveredOrders: counts.delivered,
    cancelledOrders: counts.cancelled,
    providerBreakdown: {
      store: {
        total: counts.total,
        delivered: counts.delivered,
        cancelled: counts.cancelled,
        ratio: successRatio,
      },
    },
    label: UNVERIFIED_LABEL,
  };
}

export async function fetchBdCourier(apiKey: string, phone: string): Promise<
  { ok: true; summary: CourierSummary; payload: unknown } | { ok: false; error: string }
> {
  let lastError = "কুরিয়ার API সাড়া দেয়নি।";
  for (const attempt of bdCourierAttempts(phone)) {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
    };
    if (attempt.method === "POST") headers["Content-Type"] = "application/json";
    try {
      const response = await fetch(attempt.url, {
        method: attempt.method,
        headers,
        body: attempt.body,
        signal: AbortSignal.timeout(8000),
      });
      if (response.status === 401 || response.status === 403) {
        lastError = "কুরিয়ার API কী গ্রহণ করেনি।";
        continue;
      }
      if (!response.ok) {
        lastError = "কুরিয়ার API সাড়া দেয়নি।";
        continue;
      }
      const payload = (await response.json()) as unknown;
      const summary = parseBdCourierPayload(payload);
      if (!summary) {
        lastError = "কুরিয়ার API-এর উত্তর পড়া যায়নি।";
        continue;
      }
      return { ok: true, summary, payload };
    } catch {
      lastError = "কুরিয়ার API সাড়া দেয়নি।";
    }
  }
  return { ok: false, error: lastError };
}
