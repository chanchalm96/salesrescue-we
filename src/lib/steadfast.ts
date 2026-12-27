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
  /** A second number for the rider, and what is inside: both optional. */
  alternativePhone?: string | null;
  description?: string | null;
};

export type SteadfastConsignment = { consignmentId: string; trackingCode: string; status: string };

export class SteadfastError extends Error {
  /** True when Steadfast refused the keys, so the shop should re-enter them. */
  auth: boolean;
  /** HTTP status and Steadfast's own error code, when it sent one (e.g. PICKUP_REQUEST_EXISTS). */
  httpStatus: number;
  code: string;
  constructor(message: string, auth = false, httpStatus = 0, code = "") {
    super(message);
    this.name = "SteadfastError";
    this.auth = auth;
    this.httpStatus = httpStatus;
    this.code = code;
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
  // Steadfast puts its own code in "status" on some answers ("success" on others); any 2xx is fine.
  const status = Number(data.status ?? response.status);
  if (!response.ok || (status && (status < 200 || status >= 300))) {
    const text = errorText(data);
    const code = /PICKUP_REQUEST_EXISTS/.test(JSON.stringify(data)) ? "PICKUP_REQUEST_EXISTS" : String(data.code ?? "");
    throw new SteadfastError(text ? `Steadfast: ${text}` : `Steadfast অর্ডার নেয়নি (কোড ${response.status})।`, false, response.status, code);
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
      alternative_phone: input.alternativePhone || undefined,
      item_description: input.description ? input.description.slice(0, 250) : undefined,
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

export type SteadfastStation = { id: number; name: string; district: string };

let stationCache: { at: number; list: SteadfastStation[] } | null = null;

/** Every district's police stations (thanas), which a pickup request needs. Kept for 12 hours. */
export async function steadfastPoliceStations(keys: SteadfastKeys): Promise<SteadfastStation[]> {
  if (stationCache && Date.now() - stationCache.at < 12 * 3600 * 1000) return stationCache.list;
  const data = await call(keys, "/police_stations");
  const districts = Array.isArray(data.data) ? (data.data as Record<string, unknown>[]) : [];
  const list: SteadfastStation[] = [];
  for (const district of districts) {
    const districtName = String(district.name ?? "").trim();
    const stations = Array.isArray(district.policestations) ? (district.policestations as Record<string, unknown>[]) : [];
    for (const station of stations) {
      const id = Number(station.id);
      const name = String(station.name ?? "").trim();
      if (Number.isInteger(id) && id > 0 && name && Number(station.status ?? 1) === 1) list.push({ id, name, district: districtName });
    }
  }
  list.sort((a, b) => a.district.localeCompare(b.district) || a.name.localeCompare(b.name));
  if (list.length) stationCache = { at: Date.now(), list };
  return list;
}

export type SteadfastPickupInput = { addressId: number; policeStationId: number; address: string; phone: string; quantity: number; note?: string | null };

/** Asks Steadfast to send a rider to collect parcels. Returns Steadfast's pickup request id. */
export async function steadfastPickupRequest(keys: SteadfastKeys, input: SteadfastPickupInput): Promise<string> {
  const data = await call(keys, "/create_pickup_request", {
    method: "POST",
    body: {
      address_id: input.addressId,
      police_station_id: input.policeStationId,
      address: input.address.slice(0, 250),
      contact_number: input.phone,
      estim_qty: Math.max(1, Math.round(input.quantity)),
      note: input.note ? input.note.slice(0, 250) : undefined,
    },
  });
  const request = (data.data ?? {}) as Record<string, unknown>;
  return String(request.id ?? "").trim();
}
