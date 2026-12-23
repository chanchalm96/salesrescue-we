import "server-only";

/**
 * Carrybee Developers' API v2 (https://developers.carrybee.com/api/v2).
 * Each shop uses its own Client ID, Client Secret and Client Context from the Carrybee merchant
 * panel; they go in three headers on every call (no token step). Weight is in grams and money in
 * whole taka. City, zone and area are optional when booking: Carrybee reads them from the address.
 */

export type CarrybeeKeys = {
  clientId: string;
  clientSecret: string;
  clientContext: string;
  /** The Carrybee pickup store parcels are booked from. */
  storeId?: string | null;
};

export type CarrybeeStore = { id: string; name: string; address: string; active: boolean; isDefault: boolean };
export type CarrybeePlace = { id: number; name: string };

export type CarrybeeOrderInput = {
  merchantOrderId: string;
  name: string;
  phone: string;
  address: string;
  cod: number;
  note?: string | null;
  description?: string | null;
  quantity?: number;
  weightGrams?: number;
  cityId?: number | null;
  zoneId?: number | null;
};

export type CarrybeeConsignment = { consignmentId: string; status: string; deliveryFee: number | null };

export class CarrybeeError extends Error {
  /** True when Carrybee refused the keys, so the shop should re-enter them. */
  auth: boolean;
  constructor(message: string, auth = false) {
    super(message);
    this.name = "CarrybeeError";
    this.auth = auth;
  }
}

function baseUrl(): string {
  return (process.env.CARRYBEE_BASE_URL || "https://developers.carrybee.com").replace(/\/$/, "");
}

/** Carrybee's reason: a 422 lists each rejected field under "causes"; otherwise "message". */
function errorText(data: Record<string, unknown>): string {
  const causes = data.causes;
  if (causes && typeof causes === "object" && !Array.isArray(causes)) {
    const fields = Object.keys(causes as Record<string, unknown>).map((field) => field.replace(/_/g, " "));
    if (fields.length) return `এই তথ্যগুলো ঠিক নেই: ${fields.slice(0, 4).join(", ")}`;
  }
  return typeof data.message === "string" ? data.message.trim() : "";
}

async function call(keys: CarrybeeKeys, path: string, init: { method?: string; body?: unknown } = {}): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${baseUrl()}/api/v2${path}`, {
      method: init.method ?? "GET",
      headers: {
        "Client-ID": keys.clientId,
        "Client-Secret": keys.clientSecret,
        "Client-Context": keys.clientContext,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
  } catch {
    throw new CarrybeeError("Carrybee-র সার্ভারে পৌঁছানো যায়নি। একটু পরে আবার চেষ্টা করুন।");
  }
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (response.status === 401 || response.status === 403) {
    throw new CarrybeeError("Carrybee আপনার Client ID, Client Secret বা Client Context গ্রহণ করেনি। কানেকশন হাবে আবার বসান।", true);
  }
  if (response.status >= 400 || data.error === true) {
    const text = errorText(data);
    throw new CarrybeeError(text ? `Carrybee: ${text}` : `Carrybee অর্ডার নেয়নি (কোড ${response.status})।`);
  }
  return data.data;
}

function rows(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value as Record<string, unknown>[];
  if (value && typeof value === "object") {
    for (const key of ["stores", "cities", "zones", "areas", "data"]) {
      const inner = (value as Record<string, unknown>)[key];
      if (Array.isArray(inner)) return inner as Record<string, unknown>[];
    }
  }
  return [];
}

const flag = (value: unknown, fallback: boolean) => (value === undefined || value === null ? fallback : value === true || value === 1 || value === "1");

/** Checks the keys and returns the shop's Carrybee pickup stores. */
export async function carrybeeStores(keys: CarrybeeKeys): Promise<CarrybeeStore[]> {
  return rows(await call(keys, "/stores"))
    .map((row) => ({
      id: String(row.id ?? row.store_id ?? "").trim(),
      name: String(row.name ?? row.store_name ?? "").trim(),
      address: String(row.address ?? "").trim(),
      active: flag(row.is_active, true) && flag(row.is_approved, true),
      isDefault: flag(row.is_default_pickup_store, false),
    }))
    .filter((store) => store.id)
    .map((store) => ({ ...store, name: store.name || `Store ${store.id}` }));
}

function places(list: Record<string, unknown>[]): CarrybeePlace[] {
  return list.map((row) => ({ id: Number(row.id), name: String(row.name ?? "").trim() })).filter((place) => place.id > 0 && place.name);
}

export async function carrybeeCities(keys: CarrybeeKeys): Promise<CarrybeePlace[]> {
  return places(rows(await call(keys, "/cities")));
}

export async function carrybeeZones(keys: CarrybeeKeys, cityId: number): Promise<CarrybeePlace[]> {
  return places(rows(await call(keys, `/cities/${cityId}/zones`)));
}

export async function carrybeeCreateOrder(keys: CarrybeeKeys, input: CarrybeeOrderInput): Promise<CarrybeeConsignment> {
  if (!keys.storeId) throw new CarrybeeError("Carrybee-র কোন স্টোর থেকে পাঠাবেন সেটা কানেকশন হাবে বাছাই করুন।");
  // Limits from Carrybee's guide: name 2–99, address 10–200, notes under 255, weight 1–25,000 g, COD up to 1,00,000.
  const address = input.address.length < 10 ? input.address.padEnd(10, ".") : input.address;
  const quantity = Math.min(200, Math.max(1, Math.round(input.quantity ?? 1)));
  const body: Record<string, unknown> = {
    store_id: keys.storeId,
    merchant_order_id: input.merchantOrderId.slice(0, 49),
    delivery_type: 1,
    product_type: 1,
    recipient_name: (input.name.length >= 2 ? input.name : `${input.name} `).slice(0, 99),
    recipient_phone: input.phone,
    recipient_address: address.slice(0, 200),
    item_weight: Math.min(25_000, Math.max(1, Math.round(input.weightGrams ?? 500))),
    item_quantity: quantity,
    collectable_amount: Math.min(100_000, Math.max(0, Math.round(input.cod))),
  };
  if (input.note) body.special_instruction = input.note.slice(0, 250);
  if (input.description) body.product_description = input.description.slice(0, 250);
  if (input.cityId) body.city_id = input.cityId;
  if (input.zoneId) body.zone_id = input.zoneId;
  const data = (await call(keys, "/orders", { method: "POST", body })) as Record<string, unknown> | undefined;
  const order = ((data?.order ?? data) ?? {}) as Record<string, unknown>;
  const consignmentId = String(order.consignment_id ?? "").trim();
  if (!consignmentId) throw new CarrybeeError("Carrybee অর্ডার নিয়েছে কিনা বোঝা যায়নি। Carrybee প্যানেলে একবার দেখে নিন।");
  const fee = Number(order.delivery_fee) + (Number(order.cod_fee) || 0);
  return { consignmentId, status: "pending", deliveryFee: Number.isFinite(fee) ? fee : null };
}

/** The parcel's current status, already in SalesRescue's courier-status words. */
export async function carrybeeOrderStatus(keys: CarrybeeKeys, consignmentId: string): Promise<string | null> {
  const data = (await call(keys, `/orders/${encodeURIComponent(consignmentId)}/details`)) as Record<string, unknown> | undefined;
  const raw = String(data?.transfer_status ?? "").trim();
  return raw ? carrybeeStatus(raw) : null;
}

/**
 * Carrybee's event and status words ("order.delivered", "order.paid-return", "delivery_failed", ...)
 * mapped to the statuses the rest of SalesRescue already understands (Steadfast's set).
 */
export function carrybeeStatus(raw: string): string {
  const s = raw
    .toLowerCase()
    .replace(/^order\./, "")
    .replace(/[\s-]+/g, "_")
    .trim();
  if (!s) return "pending";
  if (s === "delivered" || s === "paid" || s === "exchange" || s === "exchanged") return "delivered";
  if (s.startsWith("partial")) return "partial_delivered";
  if (s.startsWith("return") || s === "paid_return" || s === "pickup_cancelled" || s === "cancelled" || s === "canceled" || s === "create_failed")
    return "cancelled";
  if (s === "delivery_failed" || s === "delivery_on_hold" || s === "on_hold" || s === "hold" || s === "pickup_failed") return "hold";
  return "pending";
}

export function carrybeeTrackingUrl(consignmentId: string): string {
  return `https://carrybee.com/track?id=${encodeURIComponent(consignmentId)}`;
}
