import "server-only";

import { getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { connectedKeys, loadCourier } from "@/lib/courier-booking";
import { normalizeBdPhone } from "@/lib/phone";
import { SteadfastError, steadfastPickupRequest, steadfastPoliceStations, type SteadfastStation } from "@/lib/steadfast";

/** Where the Steadfast rider comes to collect parcels: saved once, used for every pickup. */
/** addressId: the pickup address ID from the Steadfast panel, which Steadfast now requires. */
export type PickupPlace = { address: string; phone: string; stationId: number; stationName: string; district: string; addressId: number | null };
export type PickupRecord = { id: string; ref: string | null; quantity: number; createdAt: string };
export type TodayParcel = { id: string; name: string | null; phone: string | null; consignmentId: string; cod: number | null; labelPrinted: boolean; bookedAt: string };

export type PickupView = {
  ok: true;
  provider: string | null;
  /** Rider pickup through the app is for Steadfast only; other couriers use their own panel. */
  supported: boolean;
  place: PickupPlace | null;
  /** Parcels booked through SalesRescue today (Bangladesh time) with the connected courier. */
  today: TodayParcel[];
  pickupsToday: PickupRecord[];
};

const TODAY_SQL = `(now() AT TIME ZONE 'Asia/Dhaka')::date`;

function asPlace(raw: unknown): PickupPlace | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  const stationId = Number(value.stationId);
  const address = String(value.address ?? "").trim();
  const phone = String(value.phone ?? "").trim();
  if (!address || !phone || !Number.isInteger(stationId) || stationId <= 0) return null;
  const addressId = Number(value.addressId);
  return {
    address,
    phone,
    stationId,
    stationName: String(value.stationName ?? ""),
    district: String(value.district ?? ""),
    addressId: Number.isInteger(addressId) && addressId > 0 ? addressId : null,
  };
}

export async function pickupView(storeId: string): Promise<PickupView> {
  const courier = await loadCourier(storeId);
  const provider = courier.provider && connectedKeys(courier) ? courier.provider : null;
  const sql = getSql();
  const [storeRows, parcelRows, pickupRows] = await Promise.all([
    sql.query(`SELECT courier_pickup FROM stores WHERE id = $1`, [storeId]) as Promise<Record<string, unknown>[]>,
    provider
      ? (sql.query(
          `SELECT id, customer_name, COALESCE(phone_normalized, phone_raw) AS phone, courier_consignment_id, courier_cod, label_printed_at, courier_booked_at
           FROM leads
           WHERE store_id = $1 AND courier_provider = $2 AND courier_consignment_id IS NOT NULL
             AND (courier_booked_at AT TIME ZONE 'Asia/Dhaka')::date = ${TODAY_SQL}
             -- Only parcels still waiting for the rider: not ones already on the way, delivered or returned
             -- (e.g. a parcel booked in Steadfast's own app and linked here today by its ID).
             AND COALESCE(courier_status, '') IN ('', 'pending', 'in_review', 'booking', 'booked')
           ORDER BY courier_booked_at DESC LIMIT 200`,
          [storeId, provider],
        ) as Promise<Record<string, unknown>[]>)
      : Promise.resolve([] as Record<string, unknown>[]),
    sql.query(
      `SELECT id, courier_ref, quantity, created_at FROM courier_pickups
       WHERE store_id = $1 AND (created_at AT TIME ZONE 'Asia/Dhaka')::date = ${TODAY_SQL}
       ORDER BY created_at DESC`,
      [storeId],
    ) as Promise<Record<string, unknown>[]>,
  ]);
  return {
    ok: true,
    provider,
    supported: provider === "steadfast",
    place: asPlace(storeRows[0]?.courier_pickup),
    today: parcelRows.map((row) => ({
      id: String(row.id),
      name: row.customer_name ? String(row.customer_name) : null,
      phone: row.phone ? String(row.phone) : null,
      consignmentId: String(row.courier_consignment_id),
      cod: row.courier_cod === null || row.courier_cod === undefined ? null : Number(row.courier_cod),
      labelPrinted: Boolean(row.label_printed_at),
      bookedAt: new Date(String(row.courier_booked_at)).toISOString(),
    })),
    pickupsToday: pickupRows.map((row) => ({
      id: String(row.id),
      ref: row.courier_ref ? String(row.courier_ref) : null,
      quantity: Number(row.quantity) || 0,
      createdAt: new Date(String(row.created_at)).toISOString(),
    })),
  };
}

async function steadfastKeys(storeId: string) {
  const courier = await loadCourier(storeId);
  if (courier.provider !== "steadfast" || !courier.keys || !connectedKeys(courier)) {
    throw new HttpError(400, "রাইডার ডাকা এখন শুধু Steadfast-এর জন্য। কানেকশন হাবে Steadfast যুক্ত করুন।");
  }
  return courier.keys;
}

export const PICKUP_EXISTS_MESSAGE = "এই ঠিকানায় আগের রাইডার রিকোয়েস্ট এখনো চালু আছে, রাইডার আসবে। নতুন করে ডাকার দরকার নেই।";

export const STEADFAST_ADDRESS_ID_HELP =
  "Steadfast এখন পিকআপ ঠিকানার আইডি চায়। \"বদলান\" চেপে Steadfast প্যানেলের পিকআপ ঠিকানার আইডি নম্বরটা বসিয়ে সেভ করুন।";

function courierFailure(error: unknown): never {
  if (error instanceof SteadfastError) throw new HttpError(error.auth ? 400 : 502, error.message);
  throw error;
}

export async function pickupStations(storeId: string): Promise<SteadfastStation[]> {
  const keys = await steadfastKeys(storeId);
  try {
    return await steadfastPoliceStations(keys);
  } catch (error) {
    courierFailure(error);
  }
}

export async function savePickupPlace(storeId: string, input: { address: string; phone: string; stationId: number; addressId: number }): Promise<PickupPlace> {
  const address = input.address.replace(/\s+/g, " ").trim();
  if (address.length < 8) throw new HttpError(400, "পিকআপের পুরো ঠিকানা দিন (বাসা/দোকান, রাস্তা, এলাকা)।");
  const phone = normalizeBdPhone(input.phone);
  if (!phone.ok) throw new HttpError(400, "রাইডার যে নম্বরে কল দেবে, সেটা ঠিক নেই। ১১ সংখ্যার মোবাইল নম্বর দিন।");
  const stations = await pickupStations(storeId);
  const station = stations.find((item) => item.id === input.stationId);
  if (!station) throw new HttpError(400, "থানা বাছাই করুন।");
  if (!Number.isInteger(input.addressId) || input.addressId <= 0) throw new HttpError(400, STEADFAST_ADDRESS_ID_HELP);
  const place: PickupPlace = {
    address: address.slice(0, 250),
    phone: phone.phone,
    stationId: station.id,
    stationName: station.name,
    district: station.district,
    addressId: input.addressId,
  };
  await getSql().query(`UPDATE stores SET courier_pickup = $2::jsonb WHERE id = $1`, [storeId, JSON.stringify(place)]);
  return place;
}

/**
 * The shop called the rider on Steadfast's own page: note it, so the bar knows today's parcels are
 * taken care of and steps aside until new ones are booked.
 */
export async function notePickupOutside(storeId: string, quantity: number): Promise<void> {
  await getSql().query(
    `INSERT INTO courier_pickups (store_id, provider, courier_ref, quantity, address, note)
     SELECT $1, 'steadfast', NULL, $2, COALESCE(courier_pickup->>'address', ''), 'Steadfast-এর পাতা থেকে'
       FROM stores
      WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM courier_pickups WHERE store_id = $1 AND created_at > now() - interval '1 minute')`,
    [storeId, Math.min(Math.max(Math.round(quantity) || 1, 1), 500)],
  );
}

/**
 * Asks Steadfast to send a rider. A second request on the same day needs `again`, so a double
 * tap or a forgotten earlier call doesn't bring two riders.
 */
export async function requestPickup(storeId: string, input: { quantity: number; note: string | null; again: boolean }): Promise<void> {
  const keys = await steadfastKeys(storeId);
  const sql = getSql();
  const rows = (await sql.query(
    `SELECT courier_pickup,
       (SELECT COUNT(*) FROM courier_pickups WHERE store_id = $1 AND (created_at AT TIME ZONE 'Asia/Dhaka')::date = ${TODAY_SQL}) AS today,
       (SELECT COUNT(*) FROM courier_pickups WHERE store_id = $1 AND created_at > now() - interval '1 minute') AS recent
     FROM stores WHERE id = $1`,
    [storeId],
  )) as Record<string, unknown>[];
  const place = asPlace(rows[0]?.courier_pickup);
  if (!place) throw new HttpError(400, "আগে পিকআপের ঠিকানা, থানা আর ফোন নম্বর সেভ করুন।");
  if (!place.addressId) throw new HttpError(400, STEADFAST_ADDRESS_ID_HELP);
  if (Number(rows[0]?.recent ?? 0) > 0) throw new HttpError(429, "এইমাত্র রাইডার ডাকা হয়েছে। এক মিনিট পরে আবার চেষ্টা করুন।");
  if (Number(rows[0]?.today ?? 0) > 0 && !input.again) {
    throw new HttpError(409, "আজ একবার রাইডার ডাকা হয়েছে। আবার ডাকলে আরেকজন রাইডার আসতে পারে।");
  }
  const quantity = Math.round(input.quantity);
  if (!Number.isFinite(quantity) || quantity < 1 || quantity > 500) throw new HttpError(400, "কয়টা পার্সেল, সংখ্যাটা দিন (১–৫০০)।");
  let ref = "";
  try {
    ref = await steadfastPickupRequest(keys, { addressId: place.addressId, policeStationId: place.stationId, address: place.address, phone: place.phone, quantity, note: input.note });
  } catch (error) {
    if (error instanceof SteadfastError && /address id/i.test(error.message)) throw new HttpError(400, STEADFAST_ADDRESS_ID_HELP);
    // Steadfast already has an open request for this address: the rider is coming, no second one.
    if (error instanceof SteadfastError && (error.code === "PICKUP_REQUEST_EXISTS" || error.httpStatus === 409)) {
      throw new HttpError(409, PICKUP_EXISTS_MESSAGE);
    }
    courierFailure(error);
  }
  await sql.query(`INSERT INTO courier_pickups (store_id, provider, courier_ref, quantity, address, note) VALUES ($1, 'steadfast', $2, $3, $4, $5)`, [
    storeId,
    ref.slice(0, 40) || null,
    quantity,
    place.address,
    input.note,
  ]);
}
