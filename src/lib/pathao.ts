import "server-only";

import { createHash } from "node:crypto";

/**
 * Pathao Courier merchant API (https://api-hermes.pathao.com/aladdin/api/v1).
 * Each shop uses its own client id/secret (Pathao merchant panel → Developer API) and its own
 * Pathao login. An access token is issued from those and kept in memory until shortly before it expires.
 */

export type PathaoKeys = {
  clientId: string;
  clientSecret: string;
  username: string;
  password: string;
  /** The Pathao pickup store parcels are booked from. */
  storeId?: number | null;
};

export type PathaoStore = { id: number; name: string; address: string; active: boolean; isDefault: boolean };
export type PathaoPlace = { id: number; name: string };

export type PathaoOrderInput = {
  merchantOrderId: string;
  name: string;
  phone: string;
  address: string;
  cod: number;
  note?: string | null;
  description?: string | null;
  quantity?: number;
  weightKg?: number;
  cityId?: number | null;
  zoneId?: number | null;
  areaId?: number | null;
};

export type PathaoConsignment = { consignmentId: string; status: string; deliveryFee: number | null };

export class PathaoError extends Error {
  /** True when Pathao refused the login or the keys, so the shop should re-enter them. */
  auth: boolean;
  constructor(message: string, auth = false) {
    super(message);
    this.name = "PathaoError";
    this.auth = auth;
  }
}

function baseUrl(): string {
  return (process.env.PATHAO_BASE_URL || "https://api-hermes.pathao.com").replace(/\/$/, "");
}

/** Pathao's first readable error, e.g. {errors: {recipient_phone: ["..."]}} or {message: "..."}. */
function errorText(data: Record<string, unknown>): string {
  const errors = data.errors;
  if (errors && typeof errors === "object") {
    for (const value of Object.values(errors as Record<string, unknown>)) {
      const first = Array.isArray(value) ? value[0] : value;
      if (typeof first === "string" && first.trim()) return first.trim();
    }
  }
  if (typeof data.message === "string" && data.message.trim()) return data.message.trim();
  if (typeof data.error_description === "string" && data.error_description.trim()) return data.error_description.trim();
  return "";
}

async function send(path: string, init: { method?: string; body?: unknown; token?: string }): Promise<{ status: number; data: Record<string, unknown> }> {
  let response: Response;
  try {
    response = await fetch(`${baseUrl()}${path}`, {
      method: init.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
  } catch {
    throw new PathaoError("Pathao-র সার্ভারে পৌঁছানো যায়নি। একটু পরে আবার চেষ্টা করুন।");
  }
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: response.status, data };
}

const tokens = new Map<string, { token: string; expiresAt: number }>();

function tokenKey(keys: PathaoKeys): string {
  return createHash("sha256").update(`${keys.clientId}\n${keys.clientSecret}\n${keys.username}\n${keys.password}`).digest("hex");
}

async function issueToken(keys: PathaoKeys, fresh = false): Promise<string> {
  const key = tokenKey(keys);
  const cached = tokens.get(key);
  if (!fresh && cached && cached.expiresAt > Date.now()) return cached.token;
  const { status, data } = await send("/aladdin/api/v1/issue-token", {
    method: "POST",
    body: {
      client_id: keys.clientId,
      client_secret: keys.clientSecret,
      grant_type: "password",
      username: keys.username,
      password: keys.password,
    },
  });
  const token = typeof data.access_token === "string" ? data.access_token : "";
  if (status >= 400 || !token) {
    throw new PathaoError("Pathao আপনার Client ID, Client Secret, ইমেইল বা পাসওয়ার্ড গ্রহণ করেনি। কানেকশন হাবে আবার বসান।", true);
  }
  const seconds = Number(data.expires_in ?? 3600);
  // Renew an hour early (or at half-life for short tokens) so a booking never meets an expired token.
  const margin = Math.min(3600, Math.max(60, seconds / 2));
  tokens.set(key, { token, expiresAt: Date.now() + Math.max(60, seconds - margin) * 1000 });
  return token;
}

async function call(keys: PathaoKeys, path: string, init: { method?: string; body?: unknown } = {}): Promise<Record<string, unknown>> {
  let token = await issueToken(keys);
  let result = await send(path, { ...init, token });
  if (result.status === 401) {
    token = await issueToken(keys, true);
    result = await send(path, { ...init, token });
  }
  const { status, data } = result;
  if (status === 401 || status === 403) {
    throw new PathaoError("Pathao আপনার অ্যাকাউন্টের অনুমতি দেয়নি। কানেকশন হাবে আবার যুক্ত করুন।", true);
  }
  const code = Number(data.code ?? status);
  if (status >= 400 || (code && code >= 400) || data.type === "error") {
    const text = errorText(data);
    throw new PathaoError(text ? `Pathao: ${text}` : `Pathao অর্ডার নেয়নি (কোড ${status})।`);
  }
  return data;
}

function list(data: Record<string, unknown>): Record<string, unknown>[] {
  const outer = data.data as Record<string, unknown> | unknown[] | undefined;
  if (Array.isArray(outer)) return outer as Record<string, unknown>[];
  const inner = outer && typeof outer === "object" ? (outer as Record<string, unknown>).data : undefined;
  return Array.isArray(inner) ? (inner as Record<string, unknown>[]) : [];
}

/** Checks the login and returns the shop's Pathao pickup stores. */
export async function pathaoStores(keys: PathaoKeys): Promise<PathaoStore[]> {
  const data = await call(keys, "/aladdin/api/v1/stores");
  return list(data)
    .map((row) => ({
      id: Number(row.store_id),
      name: String(row.store_name ?? "").trim() || `Store ${String(row.store_id)}`,
      address: String(row.store_address ?? "").trim(),
      active: row.is_active === undefined ? true : Boolean(Number(row.is_active)) || row.is_active === true,
      isDefault: Boolean(Number(row.is_default_store ?? 0)) || row.is_default_store === true,
    }))
    .filter((store) => Number.isFinite(store.id) && store.id > 0);
}

export async function pathaoCities(keys: PathaoKeys): Promise<PathaoPlace[]> {
  const data = await call(keys, "/aladdin/api/v1/city-list");
  return list(data)
    .map((row) => ({ id: Number(row.city_id), name: String(row.city_name ?? "").trim() }))
    .filter((place) => place.id > 0 && place.name);
}

export async function pathaoZones(keys: PathaoKeys, cityId: number): Promise<PathaoPlace[]> {
  const data = await call(keys, `/aladdin/api/v1/cities/${cityId}/zone-list`);
  return list(data)
    .map((row) => ({ id: Number(row.zone_id), name: String(row.zone_name ?? "").trim() }))
    .filter((place) => place.id > 0 && place.name);
}

export async function pathaoCreateOrder(keys: PathaoKeys, input: PathaoOrderInput): Promise<PathaoConsignment> {
  if (!keys.storeId) throw new PathaoError("Pathao-র কোন স্টোর থেকে পাঠাবেন সেটা কানেকশন হাবে বাছাই করুন।");
  const body: Record<string, unknown> = {
    store_id: keys.storeId,
    merchant_order_id: input.merchantOrderId,
    recipient_name: input.name.slice(0, 100),
    recipient_phone: input.phone,
    recipient_address: input.address.slice(0, 220),
    delivery_type: 48,
    item_type: 2,
    item_quantity: Math.max(1, Math.round(input.quantity ?? 1)),
    item_weight: String(Math.min(10, Math.max(0.5, input.weightKg ?? 0.5))),
    amount_to_collect: Math.max(0, Math.round(input.cod)),
  };
  if (input.note) body.special_instruction = input.note.slice(0, 250);
  if (input.description) body.item_description = input.description.slice(0, 250);
  if (input.cityId) body.recipient_city = input.cityId;
  if (input.zoneId) body.recipient_zone = input.zoneId;
  if (input.areaId) body.recipient_area = input.areaId;
  const data = await call(keys, "/aladdin/api/v1/orders", { method: "POST", body });
  const row = (data.data ?? {}) as Record<string, unknown>;
  const consignmentId = String(row.consignment_id ?? "").trim();
  if (!consignmentId) throw new PathaoError("Pathao অর্ডার নিয়েছে কিনা বোঝা যায়নি। Pathao প্যানেলে একবার দেখে নিন।");
  const fee = Number(row.delivery_fee);
  return { consignmentId, status: pathaoStatus(String(row.order_status ?? "pending")), deliveryFee: Number.isFinite(fee) ? fee : null };
}

/** The parcel's current status, already in SalesRescue's courier-status words. */
export async function pathaoOrderStatus(keys: PathaoKeys, consignmentId: string): Promise<string | null> {
  const data = await call(keys, `/aladdin/api/v1/orders/${encodeURIComponent(consignmentId)}/info`);
  const row = (data.data ?? {}) as Record<string, unknown>;
  const raw = String(row.order_status_slug ?? row.order_status ?? "").trim();
  return raw ? pathaoStatus(raw) : null;
}

/**
 * Pathao's status words ("Delivered", "Pickup_Cancelled", "order.delivery-failed", ...) mapped to the
 * statuses the rest of SalesRescue already understands (Steadfast's set), so badges, the money view
 * and the "couldn't deliver" SMS work the same for both couriers.
 */
export function pathaoStatus(raw: string): string {
  const s = raw
    .toLowerCase()
    .replace(/^order\./, "")
    .replace(/[\s-]+/g, "_")
    .trim();
  if (!s) return "pending";
  if (s === "delivered" || s === "paid") return "delivered";
  if (s.startsWith("partial")) return "partial_delivered";
  if (s === "exchanged") return "delivered";
  if (["returned", "return", "paid_return", "pickup_cancelled", "pickup_cancel", "cancelled", "canceled"].includes(s)) return "cancelled";
  if (["delivery_failed", "on_hold", "hold", "pickup_failed"].includes(s)) return "hold";
  return "pending";
}

export function pathaoTrackingUrl(consignmentId: string, phone?: string | null): string {
  const params = new URLSearchParams({ consignment_id: consignmentId });
  if (phone) params.set("phone", phone);
  return `https://merchant.pathao.com/tracking?${params.toString()}`;
}
