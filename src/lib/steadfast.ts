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

const KNOWN_CODES = ["PICKUP_REQUEST_EXISTS", "THIS_INVOICE_ALREADY_EXISTS", "SERVICE_TEMPORARILY_SUSPENDED", "SERVICE_AVAILABILITY_UNAVAILABLE"];

/** Steadfast's machine-readable code: in "code", or inside an "errors" list. */
function knownCode(data: Record<string, unknown>): string {
  const text = JSON.stringify(data);
  return KNOWN_CODES.find((code) => text.includes(code)) ?? String(data.code ?? "");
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
  // Steadfast counts failed logins: 10 in five minutes locks the keys out for an hour, so a refused
  // key is marked "auth" and every caller stops asking until the shop enters the keys again.
  if (response.status === 401) {
    throw new SteadfastError("Steadfast আপনার API Key বা Secret Key গ্রহণ করেনি। কানেকশন হাবে আবার বসান।", true, 401);
  }
  if (response.status === 403) {
    throw new SteadfastError(
      "Steadfast বলছে আপনার অ্যাকাউন্ট এখন চালু নেই, বা মালিকানার (KYC) তথ্য আবার জমা দিতে হবে। Steadfast প্যানেলে ঢুকে দেখুন বা Steadfast সাপোর্টে কথা বলুন।",
      true,
      403,
    );
  }
  if (response.status === 429) {
    throw new SteadfastError("Steadfast-এ অল্প সময়ে অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।", false, 429);
  }
  // Steadfast puts its own code in "status" on some answers ("success" on others); any 2xx is fine.
  // /payments answers "status": 1, so only an HTTP-looking code (100-599) outside 2xx counts as a refusal.
  const status = Number(data.status ?? response.status);
  const refused = Number.isFinite(status) && status >= 100 && status < 600 && (status < 200 || status >= 300);
  if (!response.ok || refused) {
    const code = knownCode(data);
    if (code === "SERVICE_TEMPORARILY_SUSPENDED") {
      throw new SteadfastError(
        "এই ঠিকানায় Steadfast-এর ডেলিভারি এখন সাময়িক বন্ধ আছে (যেমন বন্যা বা অবরোধ)। কিছুদিন পরে আবার বুক করুন, অথবা অন্য কুরিয়ারে পাঠান।",
        false,
        response.status,
        code,
      );
    }
    if (code === "SERVICE_AVAILABILITY_UNAVAILABLE") {
      throw new SteadfastError("Steadfast এই মুহূর্তে এলাকাটা যাচাই করতে পারেনি। একটু পরে আবার চেষ্টা করুন।", false, response.status, code);
    }
    const text = errorText(data);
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
  const body = {
      invoice: input.invoice,
      recipient_name: input.name.slice(0, 100),
      recipient_phone: input.phone,
      recipient_address: input.address.slice(0, 250),
      cod_amount: Math.max(0, Math.round(input.cod)),
      note: input.note ? input.note.slice(0, 250) : undefined,
      alternative_phone: input.alternativePhone || undefined,
      item_description: input.description ? input.description.slice(0, 250) : undefined,
  };
  let data: Record<string, unknown>;
  try {
    data = await call(keys, "/create_order", { method: "POST", body });
  } catch (error) {
    if (!(error instanceof SteadfastError)) throw error;
    if (error.code === "SERVICE_AVAILABILITY_UNAVAILABLE") {
      // Steadfast says this one is safe to send again in a moment.
      await new Promise((resolve) => setTimeout(resolve, 2000));
      data = await call(keys, "/create_order", { method: "POST", body });
    } else if (error.code === "THIS_INVOICE_ALREADY_EXISTS") {
      // The invoice comes from the lead id, so an earlier try (e.g. one that timed out) already booked
      // this very order: pick that parcel up instead of failing.
      const found = await steadfastFindByInvoice(keys, input.invoice);
      if (found) return found;
      throw new SteadfastError("এই অর্ডার আগেই Steadfast-এ বুক হয়েছে। Steadfast প্যানেলে কনসাইনমেন্ট আইডিটা দেখে \"আইডি বসান\" দিয়ে যুক্ত করুন।", false, 0, error.code);
    } else {
      throw error;
    }
  }
  const consignment = (data.consignment ?? {}) as Record<string, unknown>;
  const consignmentId = String(consignment.consignment_id ?? "").trim();
  if (!consignmentId) throw new SteadfastError("Steadfast অর্ডার নিয়েছে কিনা বোঝা যায়নি। Steadfast প্যানেলে একবার দেখে নিন।");
  return {
    consignmentId,
    trackingCode: String(consignment.tracking_code ?? "").trim(),
    status: String(consignment.status ?? "in_review").trim() || "in_review",
  };
}

/** A parcel already booked with this invoice (our own order number), from its tracking history. */
async function steadfastFindByInvoice(keys: SteadfastKeys, invoice: string): Promise<SteadfastConsignment | null> {
  const data = await call(keys, `/trackings_by_invoice/${encodeURIComponent(invoice)}`);
  const steps = Array.isArray(data.tracking) ? (data.tracking as Record<string, unknown>[]) : [];
  const consignmentId = String(steps.find((step) => step.consignment_id)?.consignment_id ?? "").trim();
  if (!consignmentId) return null;
  const status = await call(keys, `/status_by_invoice/${encodeURIComponent(invoice)}`).catch(() => ({}) as Record<string, unknown>);
  return { consignmentId, trackingCode: "", status: String(status.delivery_status ?? "").trim() || "in_review" };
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

export type SteadfastPayout = { id: string; amount: number; method: string; status: string; createdAt: string | null; paidAt: string | null };

/** Payouts Steadfast has made to the shop, newest first, ten a page. */
export async function steadfastPayouts(keys: SteadfastKeys, page = 1): Promise<SteadfastPayout[]> {
  const data = await call(keys, `/payments?sort=desc&page=${Math.max(1, Math.round(page))}`);
  const list = Array.isArray(data.payments) ? (data.payments as Record<string, unknown>[]) : Array.isArray(data.data) ? (data.data as Record<string, unknown>[]) : [];
  return list
    .map((p) => ({
      id: String(p.payment_id ?? p.id ?? "").trim(),
      amount: Math.round(Number(p.total ?? p.amount ?? 0)) || 0,
      method: String(p.method ?? "").trim(),
      status: String(p.status_label ?? p.status ?? "").trim(),
      createdAt: typeof p.created_at === "string" ? p.created_at : null,
      paidAt: typeof p.paid_at === "string" ? p.paid_at : null,
    }))
    .filter((p) => p.id);
}

/**
 * Every parcel one payout settled, as a table (header row, then one row per parcel), so it goes
 * through the same matching as a payment file downloaded from the panel.
 */
export async function steadfastPayoutTable(keys: SteadfastKeys, payoutId: string): Promise<string[][]> {
  const number = payoutId.replace(/\D/g, "");
  if (!number) throw new SteadfastError("পেমেন্টের নম্বরটা ঠিক নেই।");
  const data = await call(keys, `/payments/${number}`);
  const payment = (data.payment ?? data.data ?? data) as Record<string, unknown>;
  const raw = [payment.consignments, payment.parcels, payment.items, data.consignments, data.parcels, data.data].find(Array.isArray) as
    | Record<string, unknown>[]
    | undefined;
  const parcels = (raw ?? []).filter((p) => p && typeof p === "object");
  if (!parcels.length) return [];
  const header = [...new Set(parcels.flatMap((p) => Object.keys(p).filter((k) => typeof p[k] !== "object" || p[k] === null)))];
  return [header, ...parcels.map((p) => header.map((k) => (p[k] === null || p[k] === undefined ? "" : String(p[k]))))];
}

/** For a parcel that did not fully arrive: how far back towards the shop it has got. */
export async function steadfastReturnStatus(keys: SteadfastKeys, consignmentId: string): Promise<string | null> {
  const data = await call(keys, `/status_with_return_status_by_cid/${encodeURIComponent(consignmentId)}`);
  const status = String(data.delivery_status ?? "").trim();
  return status || null;
}
