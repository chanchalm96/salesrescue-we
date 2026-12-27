import "server-only";

import { sendDeliveredPurchase } from "@/lib/fb-capi";
import { randomBytes } from "node:crypto";
import { getSql } from "@/lib/db";
import { HttpError, timingSafeStringEqual } from "@/lib/http";
import { findLead, PLACED_STATUS_SQL, type LeadRecord } from "@/lib/leads";
import { normalizeBdPhone } from "@/lib/phone";
import { DELIVERY_ISSUE_STATUSES, newTrackToken, notifyDeliveryIssue, notifyParcelSent } from "@/lib/parcel-notify";
import {
  CarrybeeError,
  carrybeeCities,
  carrybeeCreateOrder,
  carrybeeOrderStatus,
  carrybeeStores,
  carrybeeZones,
  type CarrybeeKeys,
} from "@/lib/carrybee";
import { matchCity, matchZone, zoneOptions, type PlaceMatch } from "@/lib/place-match";
import { learnFromDelivered } from "@/lib/place-suggest";
import { pushToStore } from "@/lib/push";
import {
  PathaoError,
  pathaoCities,
  pathaoCreateOrder,
  pathaoOrderStatus,
  pathaoStores,
  pathaoZones,
  type PathaoKeys,
  type PathaoPlace,
  type PathaoStore,
} from "@/lib/pathao";
import { seal, unseal } from "@/lib/seal";
import {
  SteadfastError,
  steadfastBalance,
  steadfastCreateOrder,
  steadfastReturnStatus,
  steadfastStatus,
  type SteadfastKeys,
} from "@/lib/steadfast";
import type { StoreRecord } from "@/lib/stores";
import { NOT_WOO_SENT_SQL, wooStatusSent } from "@/lib/woo-status";

/**
 * Booking a lead's parcel with the shop's own courier account (Steadfast, Pathao or Carrybee, one at a time).
 *
 * The shop's keys are stored encrypted. A lead is "claimed" (courier_status = 'booking') before the
 * courier is called, so two clicks can't book it twice; the invoice is derived from the lead id, so
 * Steadfast itself refuses a second booking if a reply was lost. Delivery updates arrive by webhook
 * and, as a fallback, by polling open parcels while the panel is open.
 */

const KEYS_PURPOSE = "courier-keys-v1";
const TOKEN_PURPOSE = "courier-webhook-v1";

/**
 * The shop marked the lead "already sent" itself (booked by hand, from its Facebook page, or with
 * another courier). No consignment is stored; the lead just leaves the waiting list. Can be undone.
 */
export const SENT_ELSEWHERE = "sent_elsewhere";

/** Steadfast statuses after which the parcel no longer moves. */
export const FINAL_COURIER_STATUSES = new Set(["delivered", "partial_delivered", "cancelled"]);

export type CourierProvider = "steadfast" | "pathao" | "carrybee";

export const COURIER_NAMES: Record<CourierProvider, string> = { steadfast: "Steadfast", pathao: "Pathao", carrybee: "Carrybee" };

export function courierName(provider: string | null | undefined): string {
  return provider === "pathao" ? "Pathao" : provider === "carrybee" ? "Carrybee" : "Steadfast";
}

export type CourierRow = {
  provider: CourierProvider | null;
  keys: SteadfastKeys | null;
  pathao: PathaoKeys | null;
  carrybee: CarrybeeKeys | null;
  webhookToken: string | null;
};

/** A pickup store from either courier that has them, with the id as text (Carrybee's ids are text). */
export type CourierStore = { id: string; name: string; address: string; active: boolean; isDefault: boolean };

/** Either courier's error type, so callers can tell "wrong keys" from "courier down". */
function isCourierError(error: unknown): error is SteadfastError | PathaoError | CarrybeeError {
  return error instanceof SteadfastError || error instanceof PathaoError || error instanceof CarrybeeError;
}

export async function loadCourier(storeId: string): Promise<CourierRow> {
  const rows = (await getSql().query(
    `SELECT courier_booking_provider, courier_booking_keys, courier_webhook_token FROM stores WHERE id = $1`,
    [storeId],
  )) as Record<string, unknown>[];
  const row = rows[0] ?? {};
  const rawProvider = (row.courier_booking_provider as string | null) ?? null;
  const provider: CourierProvider | null =
    rawProvider === "steadfast" || rawProvider === "pathao" || rawProvider === "carrybee" ? rawProvider : null;
  let keys: SteadfastKeys | null = null;
  let pathao: PathaoKeys | null = null;
  let carrybee: CarrybeeKeys | null = null;
  const opened = unseal(row.courier_booking_keys as string | null, KEYS_PURPOSE);
  if (opened) {
    try {
      const parsed = JSON.parse(opened) as Partial<SteadfastKeys & PathaoKeys> & Partial<Omit<CarrybeeKeys, "storeId">> & { storeId?: unknown };
      if (provider === "carrybee") {
        if (parsed.clientId && parsed.clientSecret && parsed.clientContext) {
          carrybee = {
            clientId: parsed.clientId,
            clientSecret: parsed.clientSecret,
            clientContext: parsed.clientContext,
            storeId: typeof parsed.storeId === "string" && parsed.storeId ? parsed.storeId : null,
          };
        }
      } else if (provider === "pathao") {
        if (parsed.clientId && parsed.clientSecret && parsed.username && parsed.password) {
          pathao = {
            clientId: parsed.clientId,
            clientSecret: parsed.clientSecret,
            username: parsed.username,
            password: parsed.password,
            storeId: typeof parsed.storeId === "number" ? parsed.storeId : null,
          };
        }
      } else if (parsed.apiKey && parsed.secretKey) {
        keys = { apiKey: parsed.apiKey, secretKey: parsed.secretKey };
      }
    } catch {
      keys = null;
      pathao = null;
      carrybee = null;
    }
  }
  return {
    provider,
    keys,
    pathao,
    carrybee,
    webhookToken: unseal(row.courier_webhook_token as string | null, TOKEN_PURPOSE),
  };
}

export type CourierSettingsView = {
  provider: CourierProvider | null;
  connected: boolean;
  balance: number | null;
  balanceError: string | null;
  webhookUrl: string;
  webhookToken: string | null;
  apiKeyHint: string | null;
  /** Pathao only: the login's pickup stores (when asked for) and the one parcels go from. */
  pathaoStores: PathaoStore[] | null;
  pathaoStoreId: number | null;
  pathaoStoresError: string | null;
  /** Pathao or Carrybee: the account's pickup stores (when asked for) and the one parcels go from. */
  stores: CourierStore[] | null;
  storeId: string | null;
  storesError: string | null;
  usernameHint: string | null;
};

export function connectedKeys(courier: CourierRow): boolean {
  if (courier.provider === "pathao") return Boolean(courier.pathao);
  if (courier.provider === "carrybee") return Boolean(courier.carrybee);
  return courier.provider === "steadfast" ? Boolean(courier.keys) : false;
}

function hint(value: string): string {
  return value.length <= 6 ? "••••" : `${value.slice(0, 3)}••••${value.slice(-3)}`;
}

export async function courierSettings(storeId: string, origin: string, withBalance: boolean): Promise<CourierSettingsView> {
  const courier = await loadCourier(storeId);
  const connected = connectedKeys(courier);
  let balance: number | null = null;
  let balanceError: string | null = null;
  if (connected && withBalance && courier.provider === "steadfast" && courier.keys) {
    try {
      balance = await steadfastBalance(courier.keys);
    } catch (error) {
      balanceError = error instanceof Error ? error.message : "ব্যালান্স আনা যায়নি।";
    }
  }
  let stores: PathaoStore[] | null = null;
  let storesError: string | null = null;
  if (connected && withBalance && courier.provider === "pathao" && courier.pathao) {
    try {
      stores = await pathaoStores(courier.pathao);
    } catch (error) {
      storesError = error instanceof Error ? error.message : "Pathao-র স্টোর আনা যায়নি।";
    }
  }
  let cbStores: CourierStore[] | null = null;
  let cbError: string | null = null;
  if (connected && withBalance && courier.provider === "carrybee" && courier.carrybee) {
    try {
      cbStores = await carrybeeStores(courier.carrybee);
    } catch (error) {
      cbError = error instanceof Error ? error.message : "Carrybee-র স্টোর আনা যায়নি।";
    }
  }
  const path = courier.provider === "pathao" ? "pathao" : courier.provider === "carrybee" ? "carrybee" : "steadfast";
  const isCarrybee = courier.provider === "carrybee";
  return {
    provider: connected ? courier.provider : null,
    connected,
    balance,
    balanceError,
    webhookUrl: `${origin.replace(/\/$/, "")}/api/webhooks/${path}/${storeId}`,
    webhookToken: connected ? courier.webhookToken : null,
    apiKeyHint: courier.keys ? hint(courier.keys.apiKey) : null,
    pathaoStores: stores,
    pathaoStoreId: courier.pathao?.storeId ?? null,
    pathaoStoresError: storesError,
    stores: isCarrybee ? cbStores : stores ? stores.map((store) => ({ ...store, id: String(store.id) })) : null,
    storeId: isCarrybee ? (courier.carrybee?.storeId ?? null) : courier.pathao?.storeId ? String(courier.pathao.storeId) : null,
    storesError: isCarrybee ? cbError : storesError,
    usernameHint: courier.pathao ? hint(courier.pathao.username) : courier.carrybee ? hint(courier.carrybee.clientId) : null,
  };
}

/** Checks the keys with Steadfast first, so a typo is caught here and not at the first booking. */
export async function connectSteadfast(storeId: string, keys: SteadfastKeys): Promise<number> {
  let balance: number;
  try {
    balance = await steadfastBalance(keys);
  } catch (error) {
    if (error instanceof SteadfastError) throw new HttpError(400, error.message);
    throw error;
  }
  const current = await loadCourier(storeId);
  const token = current.webhookToken ?? randomBytes(24).toString("hex");
  await getSql().query(
    `UPDATE stores SET courier_booking_provider = 'steadfast', courier_booking_keys = $2, courier_webhook_token = $3 WHERE id = $1`,
    [storeId, seal(JSON.stringify(keys), KEYS_PURPOSE), seal(token, TOKEN_PURPOSE)],
  );
  return balance;
}

/**
 * Logs in to Pathao with the shop's details first, so a typo is caught here. Picks the pickup store
 * the shop chose, else Pathao's default store, else the first active one.
 */
export async function connectPathao(storeId: string, keys: PathaoKeys): Promise<PathaoStore[]> {
  let stores: PathaoStore[];
  try {
    stores = await pathaoStores(keys);
  } catch (error) {
    if (error instanceof PathaoError) throw new HttpError(400, error.message);
    throw error;
  }
  const active = stores.filter((store) => store.active);
  if (!active.length) throw new HttpError(400, "Pathao অ্যাকাউন্টে কোনো চালু স্টোর নেই। আগে Pathao প্যানেলে একটা স্টোর বানান।");
  const chosen =
    active.find((store) => store.id === keys.storeId) ?? active.find((store) => store.isDefault) ?? active[0];
  const current = await loadCourier(storeId);
  const token = current.webhookToken ?? randomBytes(24).toString("hex");
  const saved: PathaoKeys = { ...keys, storeId: chosen.id };
  await getSql().query(
    `UPDATE stores SET courier_booking_provider = 'pathao', courier_booking_keys = $2, courier_webhook_token = $3 WHERE id = $1`,
    [storeId, seal(JSON.stringify(saved), KEYS_PURPOSE), seal(token, TOKEN_PURPOSE)],
  );
  return stores;
}

/** Changes which Pathao pickup store parcels are booked from. */
export async function setPathaoStore(storeId: string, pathaoStoreId: number): Promise<void> {
  const courier = await loadCourier(storeId);
  if (courier.provider !== "pathao" || !courier.pathao) throw new HttpError(400, "Pathao যুক্ত নেই।");
  let stores: PathaoStore[];
  try {
    stores = await pathaoStores(courier.pathao);
  } catch (error) {
    if (error instanceof PathaoError) throw new HttpError(400, error.message);
    throw error;
  }
  if (!stores.some((store) => store.id === pathaoStoreId && store.active)) throw new HttpError(400, "এই স্টোরটা Pathao-তে চালু নেই।");
  await getSql().query(`UPDATE stores SET courier_booking_keys = $2 WHERE id = $1`, [
    storeId,
    seal(JSON.stringify({ ...courier.pathao, storeId: pathaoStoreId }), KEYS_PURPOSE),
  ]);
}

/** City and zone lists change rarely: keep them for 12 hours per shop so booking stays quick. */
const placeCache = new Map<string, { at: number; places: PathaoPlace[] }>();
async function cachedPlaces(key: string, load: () => Promise<PathaoPlace[]>): Promise<PathaoPlace[]> {
  const hit = placeCache.get(key);
  if (hit && Date.now() - hit.at < 12 * 3600_000) return hit.places;
  const places = await load();
  if (places.length) placeCache.set(key, { at: Date.now(), places });
  if (placeCache.size > 2000) placeCache.delete(placeCache.keys().next().value as string);
  return places;
}

/**
 * Pathao's or Carrybee's city and zone for an address, read from what is written ("Mirpur 10, Dhaka").
 * Null when the shop uses another courier, the address names no district, or a list can't be fetched.
 */
export async function matchCourierPlace(storeId: string, address: string): Promise<PlaceMatch | null> {
  if (!address.trim()) return null;
  try {
    const courier = await loadCourier(storeId);
    const carrybee = courier.provider === "carrybee" && courier.carrybee ? courier.carrybee : null;
    const pathao = courier.provider === "pathao" && courier.pathao ? courier.pathao : null;
    if (!carrybee && !pathao) return null;
    const key = `${courier.provider}:${storeId}`;
    const cities = await cachedPlaces(`${key}:cities`, () => (carrybee ? carrybeeCities(carrybee) : pathaoCities(pathao!)));
    const city = matchCity(address, cities);
    if (!city) return null;
    const zones = await cachedPlaces(`${key}:zones:${city.id}`, () => (carrybee ? carrybeeZones(carrybee, city.id) : pathaoZones(pathao!, city.id)));
    const zone = matchZone(address, city, zones);
    return { city, zone, options: zone ? [] : zoneOptions(address, zones) };
  } catch {
    return null;
  }
}

/** Pathao's or Carrybee's cities, or a city's zones, for the booking form's optional pickers. */
export async function pathaoPlaces(storeId: string, cityId?: number | null): Promise<PathaoPlace[]> {
  const courier = await loadCourier(storeId);
  if (courier.provider === "carrybee" && courier.carrybee) {
    try {
      return cityId ? await carrybeeZones(courier.carrybee, cityId) : await carrybeeCities(courier.carrybee);
    } catch (error) {
      if (error instanceof CarrybeeError) throw new HttpError(error.auth ? 400 : 502, error.message);
      throw error;
    }
  }
  if (courier.provider !== "pathao" || !courier.pathao) throw new HttpError(400, "Pathao যুক্ত নেই।");
  try {
    return cityId ? await pathaoZones(courier.pathao, cityId) : await pathaoCities(courier.pathao);
  } catch (error) {
    if (error instanceof PathaoError) throw new HttpError(error.auth ? 400 : 502, error.message);
    throw error;
  }
}

/**
 * Checks the Carrybee keys first, so a typo is caught here. Picks the pickup store the shop chose,
 * else Carrybee's default pickup store, else the first active one.
 */
export async function connectCarrybee(storeId: string, keys: CarrybeeKeys): Promise<CourierStore[]> {
  let stores: CourierStore[];
  try {
    stores = await carrybeeStores(keys);
  } catch (error) {
    if (error instanceof CarrybeeError) throw new HttpError(400, error.message);
    throw error;
  }
  const active = stores.filter((store) => store.active);
  if (!active.length) throw new HttpError(400, "Carrybee অ্যাকাউন্টে কোনো চালু স্টোর নেই। আগে Carrybee প্যানেলে একটা স্টোর বানান।");
  const chosen = active.find((store) => store.id === keys.storeId) ?? active.find((store) => store.isDefault) ?? active[0];
  const current = await loadCourier(storeId);
  const token = current.webhookToken ?? randomBytes(24).toString("hex");
  await getSql().query(
    `UPDATE stores SET courier_booking_provider = 'carrybee', courier_booking_keys = $2, courier_webhook_token = $3 WHERE id = $1`,
    [storeId, seal(JSON.stringify({ ...keys, storeId: chosen.id }), KEYS_PURPOSE), seal(token, TOKEN_PURPOSE)],
  );
  return stores;
}

/** Changes which Pathao or Carrybee pickup store parcels are booked from. */
export async function setCourierStore(storeId: string, pickupId: string): Promise<void> {
  const courier = await loadCourier(storeId);
  if (courier.provider === "pathao") {
    const id = Number(pickupId);
    if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "একটা স্টোর বাছাই করুন।");
    return setPathaoStore(storeId, id);
  }
  if (courier.provider !== "carrybee" || !courier.carrybee) throw new HttpError(400, "Pathao বা Carrybee যুক্ত নেই।");
  let stores: CourierStore[];
  try {
    stores = await carrybeeStores(courier.carrybee);
  } catch (error) {
    if (error instanceof CarrybeeError) throw new HttpError(400, error.message);
    throw error;
  }
  if (!stores.some((store) => store.id === pickupId && store.active)) throw new HttpError(400, "এই স্টোরটা Carrybee-তে চালু নেই।");
  await getSql().query(`UPDATE stores SET courier_booking_keys = $2 WHERE id = $1`, [
    storeId,
    seal(JSON.stringify({ ...courier.carrybee, storeId: pickupId }), KEYS_PURPOSE),
  ]);
}

export async function disconnectCourier(storeId: string): Promise<void> {
  await getSql().query(`UPDATE stores SET courier_booking_provider = NULL, courier_booking_keys = NULL WHERE id = $1`, [storeId]);
}

/** What the customer pays the rider: products + delivery, minus an advance already paid. */
export function defaultCod(lead: LeadRecord): number {
  const itemsTotal = lead.cartItems.reduce((sum, item) => sum + item.price * item.qty, 0);
  const total = itemsTotal > 0 ? itemsTotal + lead.shippingCost : lead.cartValue;
  const advance = lead.advanceTrxId && lead.advanceRequired > 0 ? lead.advanceRequired : 0;
  return Math.max(0, Math.round(total - advance));
}

export function courierInvoice(leadId: string): string {
  return `SR-${leadId.replace(/-/g, "").slice(0, 16)}`;
}

/** Why this lead can't be booked as it stands, or null. */
export function courierBlocker(lead: LeadRecord): string | null {
  if (lead.courierConsignmentId) return "এই লিড আগেই কুরিয়ারে পাঠানো হয়েছে।";
  if (lead.courierStatus === SENT_ELSEWHERE) return "এই লিড আগেই কুরিয়ারে পাঠানো বলে চিহ্ন দেওয়া আছে।";
  if (wooStatusSent(lead.externalStatus)) return "আপনার সাইটে এই অর্ডার আগেই কুরিয়ারে পাঠানো দেখাচ্ছে।";
  if (lead.status === "blocked") return "ব্লক করা লিড কুরিয়ারে পাঠানো যায় না।";
  if (!lead.phoneNormalized) return "লিডে সঠিক ফোন নম্বর নেই।";
  if (!lead.address || lead.address.trim().length < 8) return "লিডে পুরো ঠিকানা নেই। আগে ঠিকানা বসান।";
  return null;
}

export type BookingInput = {
  name?: string;
  phone?: string;
  address?: string;
  cod?: number;
  note?: string | null;
  /** Steadfast only: a second number the rider can call. */
  altPhone?: string | null;
  /** Pathao or Carrybee, optional: the courier works out the city and zone from the address when these are left out. */
  cityId?: number | null;
  zoneId?: number | null;
};

export async function bookLeadCourier(store: StoreRecord, leadId: string, input: BookingInput = {}): Promise<LeadRecord | null> {
  const courier = await loadCourier(store.id);
  if (!courier.provider || !connectedKeys(courier)) {
    throw new HttpError(400, "কুরিয়ার অ্যাকাউন্ট যুক্ত নেই। কানেকশন হাবে Steadfast, Pathao বা Carrybee যুক্ত করুন।");
  }
  const provider = courier.provider;
  const lead = await findLead(store.id, leadId);
  if (!lead) throw new HttpError(404, "লিড পাওয়া যায়নি।");
  if (lead.courierConsignmentId) throw new HttpError(409, "এই লিড আগেই কুরিয়ারে পাঠানো হয়েছে।");
  if (lead.status === "blocked") throw new HttpError(400, "ব্লক করা লিড কুরিয়ারে পাঠানো যায় না।");

  const name = (input.name ?? lead.customerName ?? "").trim() || "Customer";
  const normalized = normalizeBdPhone(input.phone ?? lead.phoneNormalized ?? lead.phoneRaw ?? "");
  const phone = normalized.ok ? normalized.phone : null;
  const address = (input.address ?? lead.address ?? "").replace(/\s+/g, " ").trim();
  const cod = input.cod === undefined ? defaultCod(lead) : Math.round(input.cod);
  const note = (input.note ?? "").trim() || null;
  const altRaw = (input.altPhone ?? "").trim();
  const altNormalized = altRaw ? normalizeBdPhone(altRaw) : null;
  if (altNormalized && !altNormalized.ok) throw new HttpError(400, "বিকল্প নম্বরটা ঠিক নেই। ১১ সংখ্যার মোবাইল নম্বর দিন, অথবা খালি রাখুন।");
  const altPhone = altNormalized && altNormalized.ok && altNormalized.phone !== phone ? altNormalized.phone : null;
  if (!phone) throw new HttpError(400, "সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন।");
  if (address.length < 8) throw new HttpError(400, "পুরো ঠিকানা দিন (এলাকা, থানা, জেলা)।");
  if (!Number.isFinite(cod) || cod < 0 || cod > 500_000) throw new HttpError(400, "COD টাকার পরিমাণ ঠিক নেই।");

  // Nothing picked: use the city and zone written in the address, but only when both are found.
  let cityId = input.cityId ?? null;
  let zoneId = input.zoneId ?? null;
  if (!cityId && (provider === "pathao" || provider === "carrybee")) {
    const found = await matchCourierPlace(store.id, address);
    if (found?.zone) {
      cityId = found.city.id;
      zoneId = found.zone.id;
    }
  }

  const sql = getSql();
  const claimed = (await sql.query(
    `UPDATE leads SET courier_status = 'booking', courier_error = NULL, courier_provider = $3, updated_at = now()
     WHERE id = $2 AND store_id = $1 AND courier_consignment_id IS NULL
       AND (courier_status IS DISTINCT FROM 'booking' OR updated_at < now() - interval '2 minutes')
     RETURNING id`,
    [store.id, leadId, provider],
  )) as unknown[];
  if (!claimed.length) throw new HttpError(409, "এই লিড এখন কুরিয়ারে পাঠানো হচ্ছে। একটু পর রিফ্রেশ করুন।");

  try {
    const items = lead.cartItems;
    const description = (lead.productSummary ?? items.map((item) => `${item.name} x${item.qty}`).join(", ")) || null;
    const quantity = items.reduce((sum, item) => sum + item.qty, 0) || 1;
    const parcel =
      provider === "carrybee" && courier.carrybee
        ? await (async () => {
            const booked = await carrybeeCreateOrder(courier.carrybee!, {
              merchantOrderId: courierInvoice(lead.id),
              name,
              phone,
              address,
              cod,
              note,
              description,
              quantity,
              cityId,
              zoneId,
            });
            return { consignmentId: booked.consignmentId, trackingCode: booked.consignmentId, status: booked.status, charge: booked.deliveryFee };
          })()
        : provider === "pathao" && courier.pathao
        ? await (async () => {
            const booked = await pathaoCreateOrder(courier.pathao!, {
              merchantOrderId: courierInvoice(lead.id),
              name,
              phone,
              address,
              cod,
              note,
              description,
              quantity,
              cityId,
              zoneId,
            });
            return { consignmentId: booked.consignmentId, trackingCode: booked.consignmentId, status: booked.status, charge: booked.deliveryFee };
          })()
        : { ...(await steadfastCreateOrder(courier.keys!, { invoice: courierInvoice(lead.id), name, phone, address, cod, note, alternativePhone: altPhone, description })), charge: null as number | null };
    await sql.query(
      `UPDATE leads SET courier_consignment_id = $3, courier_tracking_code = $4, courier_status = $5, courier_cod = $6,
         courier_booked_at = now(), courier_status_at = now(), courier_error = NULL,
         booked_by_member_id = ${store.memberId ? "'" + store.memberId.replace(/[^0-9a-f-]/gi, "") + "'::uuid" : "NULL"},
         track_token = COALESCE(track_token, $9),
         customer_name = COALESCE(NULLIF($7, ''), customer_name), address = $8,
         status = CASE WHEN status IN ('incomplete', 'ordered') THEN ${PLACED_STATUS_SQL} ELSE status END,
         sms_status = CASE WHEN sms_status = 'pending' THEN 'skipped' ELSE sms_status END,
         updated_at = now()
       WHERE id = $2 AND store_id = $1`,
      [store.id, lead.id, parcel.consignmentId.slice(0, 40), parcel.trackingCode.slice(0, 60) || null, parcel.status.slice(0, 40), cod, input.name ? name : "", address.slice(0, 500), newTrackToken()],
    );
    if (parcel.charge !== null && parcel.charge >= 0) {
      await sql.query(`UPDATE leads SET courier_charge = $3 WHERE id = $2 AND store_id = $1`, [store.id, lead.id, Math.round(parcel.charge)]);
    }
    void notifyParcelSent(store.id, lead.id);
  } catch (error) {
    const text = error instanceof Error ? error.message : "কুরিয়ারে পাঠানো যায়নি।";
    await sql.query(`UPDATE leads SET courier_status = NULL, courier_error = $3, updated_at = now() WHERE id = $2 AND store_id = $1`, [
      store.id,
      lead.id,
      text.slice(0, 300),
    ]);
    if (isCourierError(error)) throw new HttpError(error.auth ? 400 : 502, text);
    throw error;
  }
  return findLead(store.id, lead.id);
}

export type BulkResult = { id: string; ok: boolean; error?: string };

/**
 * Books every call-confirmed lead that isn't booked yet (at most 30 at a time). Leads whose Woo order
 * the shop already sent to a courier from its own site ("shipped", "in-courier", ...) are left out.
 */
export async function bookConfirmedLeads(store: StoreRecord): Promise<{ results: BulkResult[]; remaining: number }> {
  const rows = (await getSql().query(
    `SELECT id FROM leads
     WHERE store_id = $1 AND call_status = 'confirmed' AND courier_consignment_id IS NULL
       AND COALESCE(courier_status, '') NOT IN ('booking', '${SENT_ELSEWHERE}')
       AND status NOT IN ('blocked', 'closed') AND source IS DISTINCT FROM 'test'
       AND COALESCE(external_status, '') NOT IN ('cancelled', 'refunded', 'failed', 'trash')
       AND ${NOT_WOO_SENT_SQL}
       AND created_at >= now() - interval '30 days'
     ORDER BY created_at ASC
     LIMIT 31`,
    [store.id],
  )) as { id: string }[];
  const batch = rows.slice(0, 30);
  const results: BulkResult[] = [];
  for (const row of batch) {
    const lead = await findLead(store.id, String(row.id));
    const blocker = lead ? courierBlocker(lead) : "লিড পাওয়া যায়নি।";
    if (blocker) {
      results.push({ id: String(row.id), ok: false, error: blocker });
      continue;
    }
    try {
      await bookLeadCourier(store, String(row.id));
      results.push({ id: String(row.id), ok: true });
    } catch (error) {
      const text = error instanceof Error ? error.message : "পাঠানো যায়নি।";
      results.push({ id: String(row.id), ok: false, error: text });
      // Wrong keys or the courier down: the rest would fail the same way.
      if (error instanceof HttpError && error.status !== 400) break;
      if (/API Key|Secret Key|Client ID|Client Context|অনুমতি দেয়নি|পৌঁছানো যায়নি|কোন স্টোর/.test(text)) break;
    }
  }
  return { results, remaining: Math.max(0, rows.length - batch.length) };
}

/** "Already sent" (or its undo) from the lead card. Never touches a lead SalesRescue booked itself. */
export async function markSentElsewhere(storeId: string, leadId: string, sent: boolean): Promise<LeadRecord | null> {
  const rows = (await getSql().query(
    sent
      ? `UPDATE leads SET courier_status = '${SENT_ELSEWHERE}', courier_status_at = now(), courier_error = NULL, updated_at = now()
         WHERE id = $2 AND store_id = $1 AND courier_consignment_id IS NULL AND courier_status IS DISTINCT FROM 'booking'
         RETURNING id`
      : `UPDATE leads SET courier_status = NULL, courier_status_at = NULL, updated_at = now()
         WHERE id = $2 AND store_id = $1 AND courier_consignment_id IS NULL AND courier_status = '${SENT_ELSEWHERE}'
         RETURNING id`,
    [storeId, leadId],
  )) as unknown[];
  const lead = await findLead(storeId, leadId);
  if (!rows.length && sent && lead?.courierConsignmentId) throw new HttpError(409, "এই লিড আগেই কুরিয়ারে পাঠানো হয়েছে।");
  if (!rows.length && sent && lead?.courierStatus === "booking") throw new HttpError(409, "এই লিড এখন কুরিয়ারে পাঠানো হচ্ছে। একটু পর রিফ্রেশ করুন।");
  return lead;
}

/** How many confirmed leads are waiting to be booked. */
export async function confirmedWaiting(storeId: string): Promise<number> {
  const rows = (await getSql().query(
    `SELECT count(*)::int AS n FROM leads
     WHERE store_id = $1 AND call_status = 'confirmed' AND courier_consignment_id IS NULL
       AND COALESCE(courier_status, '') NOT IN ('booking', '${SENT_ELSEWHERE}')
       AND status NOT IN ('blocked', 'closed') AND source IS DISTINCT FROM 'test'
       AND COALESCE(external_status, '') NOT IN ('cancelled', 'refunded', 'failed', 'trash')
       AND ${NOT_WOO_SENT_SQL}
       AND created_at >= now() - interval '30 days'`,
    [storeId],
  )) as { n: number }[];
  return Number(rows[0]?.n ?? 0);
}

const STATUS_PUSH: Record<string, string> = {
  delivered: "ডেলিভারি হয়েছে",
  partial_delivered: "আংশিক ডেলিভারি হয়েছে",
  cancelled: "পার্সেল ফেরত/বাতিল হয়েছে",
  hold: "পার্সেল হোল্ডে আছে",
  exceptional: "পার্সেল হারিয়েছে বা নষ্ট হয়েছে, কুরিয়ারের সাপোর্টে কথা বলুন",
};

/** Saves a new courier status for a parcel; tells the shop's devices when it reaches an end. */
export async function applyCourierStatus(
  storeId: string,
  consignmentId: string,
  rawStatus: string,
  money: { charge?: number | null; collected?: number | null } = {},
): Promise<boolean> {
  const status = rawStatus.trim().toLowerCase().slice(0, 40);
  if (!status) return false;
  const charge = typeof money.charge === "number" && Number.isFinite(money.charge) && money.charge >= 0 ? Math.round(money.charge) : null;
  const collected =
    typeof money.collected === "number" && Number.isFinite(money.collected) && money.collected >= 0 && (status === "delivered" || status === "partial_delivered")
      ? Math.round(money.collected)
      : null;
  if (charge !== null || collected !== null) {
    // Steadfast's own numbers replace the shop's estimate in the money view.
    await getSql().query(
      `UPDATE leads SET courier_charge = COALESCE($3, courier_charge), courier_collected = COALESCE($4, courier_collected)
       WHERE store_id = $1 AND courier_consignment_id = $2`,
      [storeId, consignmentId, charge, collected],
    );
  }
  const rows = (await getSql().query(
    `UPDATE leads SET courier_status = $3, courier_status_at = now(), updated_at = now()
     WHERE store_id = $1 AND courier_consignment_id = $2 AND courier_status IS DISTINCT FROM $3
     RETURNING id, customer_name, phone_normalized, courier_cod, courier_provider, address`,
    [storeId, consignmentId, status],
  )) as Record<string, unknown>[];
  const row = rows[0];
  if (!row) {
    await getSql().query(`UPDATE leads SET courier_status_at = now() WHERE store_id = $1 AND courier_consignment_id = $2`, [storeId, consignmentId]);
    return false;
  }
  if ((DELIVERY_ISSUE_STATUSES as readonly string[]).includes(status)) {
    void notifyDeliveryIssue(storeId, String(row.id));
    return true;
  }
  if (status === "delivered") void learnFromDelivered(row.address as string | null).catch(() => undefined);
  if (status === "delivered" || status === "partial_delivered") void sendDeliveredPurchase(storeId, String(row.id));
  const label = STATUS_PUSH[status];
  if (label) {
    const who = String(row.customer_name || row.phone_normalized || "");
    const cod = Number(row.courier_cod ?? 0);
    void pushToStore(storeId, {
      title: `${courierName(row.courier_provider as string | null)}: ${label}`,
      body: [who, cod > 0 ? `৳${cod.toLocaleString("en-US")}` : ""].filter(Boolean).join(" · "),
      url: "/dashboard?tab=leads&source=push",
      tag: `courier-${String(row.id)}`,
    }).catch(() => undefined);
  }
  return true;
}

export function webhookTokenMatches(expected: string | null, given: string): boolean {
  if (!expected || !given) return false;
  return timingSafeStringEqual(expected, given);
}

export async function storeWebhookToken(storeId: string): Promise<string | null> {
  const courier = await loadCourier(storeId);
  return courier.provider ? courier.webhookToken : null;
}

function parcelStatus(courier: CourierRow, consignmentId: string): Promise<string | null> {
  if (courier.provider === "pathao" && courier.pathao) return pathaoOrderStatus(courier.pathao, consignmentId);
  if (courier.provider === "carrybee" && courier.carrybee) return carrybeeOrderStatus(courier.carrybee, consignmentId);
  if (courier.provider === "steadfast" && courier.keys) return steadfastStatus(courier.keys, consignmentId);
  return Promise.resolve(null);
}

const lastRefresh = new Map<string, number>();

/**
 * Fallback for shops that didn't set up the webhook: while the panel is open, ask the courier about
 * open parcels at most every 20 minutes per shop, each parcel at most hourly.
 */
export async function refreshCourierStatuses(storeId: string): Promise<number> {
  const now = Date.now();
  if (now - (lastRefresh.get(storeId) ?? 0) < 20 * 60 * 1000) return 0;
  lastRefresh.set(storeId, now);
  const courier = await loadCourier(storeId);
  if (!courier.provider || !connectedKeys(courier)) return 0;
  const rows = (await getSql().query(
    `SELECT courier_consignment_id FROM leads
     WHERE store_id = $1 AND courier_provider = $2 AND courier_consignment_id IS NOT NULL
       AND COALESCE(courier_status, '') NOT IN ('delivered', 'partial_delivered', 'cancelled')
       AND courier_booked_at >= now() - interval '30 days'
       AND (courier_status_at IS NULL OR courier_status_at < now() - interval '1 hour')
     ORDER BY courier_status_at ASC NULLS FIRST
     LIMIT 15`,
    [storeId, courier.provider],
  )) as Record<string, unknown>[];
  let changed = 0;
  for (const row of rows) {
    const cid = String(row.courier_consignment_id);
    try {
      const status = await parcelStatus(courier, cid);
      if (status && (await applyCourierStatus(storeId, cid, status))) changed += 1;
    } catch (error) {
      if (isCourierError(error) && error.auth) return changed;
    }
  }
  if (courier.provider === "steadfast" && courier.keys) changed += await refreshSteadfastReturns(storeId, courier.keys);
  return changed;
}

/**
 * Steadfast says how far a returned (or partly delivered) parcel has got on its way back: being
 * readied, with a rider, or back with the shop. Each such parcel is asked about every 6 hours until
 * it is back, for 45 days.
 */
async function refreshSteadfastReturns(storeId: string, keys: SteadfastKeys): Promise<number> {
  const rows = (await getSql().query(
    `SELECT courier_consignment_id, courier_return_status FROM leads
     WHERE store_id = $1 AND courier_provider = 'steadfast' AND courier_consignment_id IS NOT NULL
       AND courier_status IN ('cancelled', 'partial_delivered')
       AND COALESCE(courier_return_status, '') NOT LIKE '%\\_return\\_received'
       AND courier_booked_at >= now() - interval '45 days'
       AND (courier_return_at IS NULL OR courier_return_at < now() - interval '6 hours')
     ORDER BY courier_return_at ASC NULLS FIRST
     LIMIT 10`,
    [storeId],
  )) as Record<string, unknown>[];
  let changed = 0;
  for (const row of rows) {
    const cid = String(row.courier_consignment_id);
    try {
      const status = await steadfastReturnStatus(keys, cid);
      const progress = status && status.includes("_return_") ? status : null;
      await getSql().query(
        `UPDATE leads SET courier_return_status = COALESCE($3, courier_return_status), courier_return_at = now() WHERE store_id = $1 AND courier_consignment_id = $2`,
        [storeId, cid, progress],
      );
      if (progress && progress !== row.courier_return_status) changed += 1;
    } catch (error) {
      if (isCourierError(error) && error.auth) break;
    }
  }
  return changed;
}

/** Asks the courier about one parcel (for the buyer's tracking page). Quietly does nothing on failure. */
export async function refreshOneParcel(storeId: string, consignmentId: string): Promise<void> {
  try {
    const courier = await loadCourier(storeId);
    if (!courier.provider || !connectedKeys(courier)) return;
    const owner = (await getSql().query(`SELECT courier_provider FROM leads WHERE store_id = $1 AND courier_consignment_id = $2 LIMIT 1`, [
      storeId,
      consignmentId,
    ])) as { courier_provider: string | null }[];
    if ((owner[0]?.courier_provider ?? "steadfast") !== courier.provider) return;
    const status = await parcelStatus(courier, consignmentId);
    if (status) await applyCourierStatus(storeId, consignmentId, status);
    else await getSql().query(`UPDATE leads SET courier_status_at = now() WHERE store_id = $1 AND courier_consignment_id = $2`, [storeId, consignmentId]);
  } catch {
    // The page still shows the last known status.
  }
}

/**
 * Puts a parcel booked outside SalesRescue (the courier's own app, e.g. Steadfast pick-n-drop) on a
 * lead, so its status, COD and charge count in the money tab. The parcel must be on the connected
 * courier account: its status is looked up there first.
 */
export async function linkParcel(
  store: StoreRecord,
  leadId: string,
  input: { consignmentId: string; cod?: number; charge?: number | null },
): Promise<LeadRecord | null> {
  const courier = await loadCourier(store.id);
  if (!courier.provider || !connectedKeys(courier)) {
    throw new HttpError(400, "কুরিয়ার অ্যাকাউন্ট যুক্ত নেই। কানেকশন হাবে Steadfast, Pathao বা Carrybee যুক্ত করুন।");
  }
  const consignmentId = input.consignmentId.replace(/\s+/g, "").slice(0, 40);
  if (!/^[A-Za-z0-9-]{4,40}$/.test(consignmentId)) throw new HttpError(400, "কনসাইনমেন্ট আইডিটা ঠিক নেই। কুরিয়ারের অ্যাপে যেভাবে আছে, সেভাবে লিখুন।");
  const lead = await findLead(store.id, leadId);
  if (!lead) throw new HttpError(404, "লিড পাওয়া যায়নি।");
  if (lead.courierConsignmentId) throw new HttpError(409, "এই লিড আগেই কুরিয়ারে পাঠানো হয়েছে।");
  const sql = getSql();
  const taken = (await sql.query(`SELECT id FROM leads WHERE store_id = $1 AND courier_consignment_id = $2 AND id <> $3 LIMIT 1`, [
    store.id,
    consignmentId,
    leadId,
  ])) as unknown[];
  if (taken.length) throw new HttpError(409, "এই কনসাইনমেন্ট আইডি আরেকটা লিডে আগেই বসানো আছে।");
  const cod = input.cod === undefined ? defaultCod(lead) : Math.round(input.cod);
  if (!Number.isFinite(cod) || cod < 0 || cod > 500_000) throw new HttpError(400, "COD টাকার পরিমাণ ঠিক নেই।");
  const charge = input.charge === undefined || input.charge === null ? null : Math.round(input.charge);
  if (charge !== null && (!Number.isFinite(charge) || charge < 0 || charge > 50_000)) throw new HttpError(400, "চার্জের পরিমাণ ঠিক নেই।");

  let status: string | null = null;
  try {
    status = await parcelStatus(courier, consignmentId);
  } catch (error) {
    // Wrong keys or the courier being down: say so, instead of "parcel not found".
    if (isCourierError(error) && (error.auth || error.message.includes("পৌঁছানো যায়নি"))) throw new HttpError(400, error.message);
    status = null;
  }
  if (!status) {
    throw new HttpError(
      404,
      `এই আইডির পার্সেল আপনার ${courierName(courier.provider)} অ্যাকাউন্টে পাওয়া যায়নি। আইডিটা মিলিয়ে দেখুন, আর পার্সেলটা এই অ্যাকাউন্ট থেকেই বুক করা কিনা দেখুন।`,
    );
  }
  const rows = (await sql.query(
    `UPDATE leads SET courier_provider = $3, courier_consignment_id = $4, courier_tracking_code = NULL, courier_status = $5,
       courier_cod = $6, courier_charge = $7, courier_booked_at = now(), courier_status_at = now(), courier_error = NULL,
       booked_by_member_id = ${store.memberId ? "'" + store.memberId.replace(/[^0-9a-f-]/gi, "") + "'::uuid" : "NULL"},
       track_token = COALESCE(track_token, $8),
       status = CASE WHEN status IN ('incomplete', 'ordered') THEN ${PLACED_STATUS_SQL} ELSE status END,
       sms_status = CASE WHEN sms_status = 'pending' THEN 'skipped' ELSE sms_status END,
       updated_at = now()
     WHERE id = $2 AND store_id = $1 AND courier_consignment_id IS NULL AND courier_status IS DISTINCT FROM 'booking'
     RETURNING id`,
    [store.id, leadId, courier.provider, consignmentId, status.toLowerCase().slice(0, 40), cod, charge, newTrackToken()],
  )) as unknown[];
  if (!rows.length) throw new HttpError(409, "এই লিড এখন কুরিয়ারে পাঠানো হচ্ছে। একটু পর রিফ্রেশ করুন।");
  return findLead(store.id, leadId);
}

/** The parcel's charge typed by the shop (e.g. a pick-n-drop rate), or null to use the usual estimate again. */
export async function setParcelCharge(storeId: string, leadId: string, charge: number | null): Promise<LeadRecord | null> {
  const rows = (await getSql().query(`UPDATE leads SET courier_charge = $3, updated_at = now() WHERE id = $2 AND store_id = $1 AND courier_consignment_id IS NOT NULL RETURNING id`, [
    storeId,
    leadId,
    charge,
  ])) as unknown[];
  if (!rows.length) throw new HttpError(400, "পার্সেল বুক হওয়ার পরে চার্জ লেখা যায়।");
  return findLead(storeId, leadId);
}

/** What the shop paid its supplier for this order; null clears it so the product cost % applies. */
export async function setSupplierCost(storeId: string, leadId: string, cost: number | null): Promise<LeadRecord | null> {
  const rows = (await getSql().query(`UPDATE leads SET supplier_cost = $3, updated_at = now() WHERE id = $2 AND store_id = $1 RETURNING id`, [
    storeId,
    leadId,
    cost,
  ])) as unknown[];
  if (!rows.length) throw new HttpError(404, "লিড পাওয়া যায়নি।");
  return findLead(storeId, leadId);
}
