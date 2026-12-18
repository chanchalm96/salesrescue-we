export const UNVERIFIED_LABEL = "স্টোর হিস্ট্রি / আনভেরিফায়েড";

export type ProviderStat = {
  total: number;
  delivered: number;
  cancelled: number;
  ratio: number | null;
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
};

export type StoreHistoryCounts = {
  total: number;
  delivered: number;
  cancelled: number;
};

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
  if (total === null && delivered === null && cancelled === null && ratioRaw === null) return null;
  const totalOrders = Math.max(0, Math.round(total ?? 0));
  const deliveredOrders = Math.max(0, Math.round(delivered ?? 0));
  const cancelledOrders = Math.max(0, Math.round(cancelled ?? 0));
  const ratio =
    ratioRaw === null
      ? totalOrders > 0
        ? Math.round((deliveredOrders / totalOrders) * 100)
        : null
      : Math.max(0, Math.min(100, Math.round(ratioRaw)));
  return { total: totalOrders, delivered: deliveredOrders, cancelled: cancelledOrders, ratio };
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
      if (key === "summary" || key === "status" || key === "message" || key === "data") continue;
      const bucket = readBucket(value);
      if (!bucket) continue;
      breakdown[key] = bucket;
    }
  }
  return breakdown;
}

export function parseBdCourierPayload(payload: unknown): CourierSummary | null {
  const providers = collectProviders(payload);
  const summary = findSummaryBucket(payload);
  const providerList = Object.values(providers);
  const totalFromProviders = providerList.reduce((sum, item) => sum + item.total, 0);
  const deliveredFromProviders = providerList.reduce((sum, item) => sum + item.delivered, 0);
  const cancelledFromProviders = providerList.reduce((sum, item) => sum + item.cancelled, 0);
  const totalOrders = summary?.total ?? totalFromProviders;
  const deliveredOrders = summary?.delivered ?? deliveredFromProviders;
  const cancelledOrders = summary?.cancelled ?? cancelledFromProviders;
  if (!summary && providerList.length === 0) return null;
  const successRatio =
    summary?.ratio ??
    (totalOrders > 0 ? Math.round((deliveredOrders / totalOrders) * 100) : null);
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
  { ok: true; summary: CourierSummary } | { ok: false; error: string }
> {
  const attempts: RequestInit[] = [
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ phone }),
    },
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
    },
  ];
  let lastError = "কুরিয়ার API সাড়া দেয়নি।";
  for (const [index, init] of attempts.entries()) {
    const url =
      index === 0
        ? "https://bdcourier.com/api/courier-check"
        : `https://bdcourier.com/api/courier-check?phone=${encodeURIComponent(phone)}`;
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(8000) });
      if (response.status === 401 || response.status === 403) {
        return { ok: false, error: "কুরিয়ার API কী গ্রহণ করেনি।" };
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
      return { ok: true, summary };
    } catch {
      lastError = "কুরিয়ার API সাড়া দেয়নি।";
    }
  }
  return { ok: false, error: lastError };
}
