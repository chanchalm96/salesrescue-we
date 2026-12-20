import "server-only";

/**
 * Steadfast Courier merchant API (https://portal.packzy.com/api/v1).
 * Every call uses the shop's own Api-Key and Secret-Key from their Steadfast panel.
 */

export type SteadfastKeys = { apiKey: string; secretKey: string };

export type SteadfastOrderInput = {
  invoice: string;
  name: string;
  phone: string;
  address: string;
  cod: number;
  note?: string | null;
};

export type SteadfastConsignment = { consignmentId: string; trackingCode: string; status: string };

export class SteadfastError extends Error {
  /** True when Steadfast refused the keys, so the shop should re-enter them. */
  auth: boolean;
  constructor(message: string, auth = false) {
    super(message);
    this.name = "SteadfastError";
    this.auth = auth;
  }
}

function baseUrl(): string {
  return (process.env.STEADFAST_BASE_URL || "https://portal.packzy.com/api/v1").replace(/\/$/, "");
}

/** Steadfast's first readable error, e.g. {errors: {recipient_phone: ["..."]}} or {message: "..."}. */
function errorText(data: Record<string, unknown>): string {
  const errors = data.errors;
  if (errors && typeof errors === "object") {
    for (const value of Object.values(errors as Record<string, unknown>)) {
      const first = Array.isArray(value) ? value[0] : value;
      if (typeof first === "string" && first.trim()) return first.trim();
    }
  }
  if (typeof data.message === "string" && data.message.trim()) return data.message.trim();
  return "";
}

async function call(keys: SteadfastKeys, path: string, init?: { method?: string; body?: unknown }): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetch(`${baseUrl()}${path}`, {
      method: init?.method ?? "GET",
      headers: {
        "Api-Key": keys.apiKey,
        "Secret-Key": keys.secretKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
  } catch {
    throw new SteadfastError("Steadfast-এর সার্ভারে পৌঁছানো যায়নি। একটু পরে আবার চেষ্টা করুন।");
  }
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (response.status === 401 || response.status === 403) {
    throw new SteadfastError("Steadfast আপনার API Key বা Secret Key গ্রহণ করেনি। কানেকশন হাবে আবার বসান।", true);
  }
  const status = Number(data.status ?? response.status);
  if (!response.ok || (status && status !== 200)) {
    const text = errorText(data);
    throw new SteadfastError(text ? `Steadfast: ${text}` : `Steadfast অর্ডার নেয়নি (কোড ${response.status})।`);
  }
  return data;
}

export async function steadfastBalance(keys: SteadfastKeys): Promise<number> {
  const data = await call(keys, "/get_balance");
  const balance = Number(data.current_balance ?? 0);
  return Number.isFinite(balance) ? balance : 0;
}

export async function steadfastCreateOrder(keys: SteadfastKeys, input: SteadfastOrderInput): Promise<SteadfastConsignment> {
  const data = await call(keys, "/create_order", {
    method: "POST",
    body: {
      invoice: input.invoice,
      recipient_name: input.name.slice(0, 100),
      recipient_phone: input.phone,
      recipient_address: input.address.slice(0, 250),
      cod_amount: Math.max(0, Math.round(input.cod)),
      note: input.note ? input.note.slice(0, 250) : undefined,
    },
  });
  const consignment = (data.consignment ?? {}) as Record<string, unknown>;
  const consignmentId = String(consignment.consignment_id ?? "").trim();
  if (!consignmentId) throw new SteadfastError("Steadfast অর্ডার নিয়েছে কিনা বোঝা যায়নি। Steadfast প্যানেলে একবার দেখে নিন।");
  return {
    consignmentId,
    trackingCode: String(consignment.tracking_code ?? "").trim(),
    status: String(consignment.status ?? "in_review").trim() || "in_review",
  };
}

export async function steadfastStatus(keys: SteadfastKeys, consignmentId: string): Promise<string | null> {
  const data = await call(keys, `/status_by_cid/${encodeURIComponent(consignmentId)}`);
  const status = String(data.delivery_status ?? "").trim();
  return status || null;
}

/** Steadfast's public tracking page for a parcel. */
export function steadfastTrackingUrl(trackingCode: string): string {
  return `https://steadfast.com.bd/t/${encodeURIComponent(trackingCode)}`;
}
