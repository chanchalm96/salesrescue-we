import "server-only";

import { createHash } from "node:crypto";
import {
  BUILTIN_COURIER_DAILY_LIMIT,
  PUBLIC_FRAUD_DAILY_LIMIT,
  courierAccessMode,
  parseBdCourierPayload,
  remainingBuiltinChecks,
  type CourierPlan,
  type CourierSummary,
  type FraudReport,
} from "@/lib/courier";
import { storePlanLimits } from "@/lib/billing";
import { asNumber, asObject, getSql } from "@/lib/db";
import { dhakaTodayKey } from "@/lib/overview-series";

let ensuring: Promise<void> | null = null;

export function ensureFraudTables(): Promise<void> {
  if (!ensuring) {
    ensuring = (async () => {
      const sql = getSql();
      await sql.query(
        `CREATE TABLE IF NOT EXISTS public_fraud_cache (
           phone TEXT PRIMARY KEY,
           payload JSONB NOT NULL,
           checked_at TIMESTAMPTZ NOT NULL DEFAULT now()
         )`,
      );
      await sql.query(
        `CREATE TABLE IF NOT EXISTS public_rate_limits (
           ip_hash TEXT NOT NULL,
           day_key TEXT NOT NULL,
           count INT NOT NULL DEFAULT 0,
           PRIMARY KEY (ip_hash, day_key)
         )`,
      );
      await sql.query(
        `CREATE TABLE IF NOT EXISTS store_courier_quota (
           store_id TEXT NOT NULL,
           day_key TEXT NOT NULL,
           count INT NOT NULL DEFAULT 0,
           PRIMARY KEY (store_id, day_key)
         )`,
      );
    })().catch((error: unknown) => {
      ensuring = null;
      throw error;
    });
  }
  return ensuring;
}

export function requestClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const real = request.headers.get("x-real-ip")?.trim();
  return real || "unknown";
}

export function hashIp(ip: string): string {
  return createHash("sha256").update(ip).digest("hex");
}

function firstCount(rows: unknown): number | null {
  const row = Array.isArray(rows) ? (rows[0] as { count?: unknown } | undefined) : undefined;
  if (!row || row.count === undefined || row.count === null) return null;
  const count = asNumber(row.count, Number.NaN);
  return Number.isFinite(count) ? count : null;
}

export async function reservePublicCheck(ipHash: string, dayKey: string): Promise<
  { ok: true; remainingChecks: number } | { ok: false }
> {
  await ensureFraudTables();
  const sql = getSql();
  const rows = await sql.query(
    `INSERT INTO public_rate_limits (ip_hash, day_key, count)
     VALUES ($1, $2, 1)
     ON CONFLICT (ip_hash, day_key)
     DO UPDATE SET count = public_rate_limits.count + 1
     WHERE public_rate_limits.count < $3
     RETURNING count`,
    [ipHash, dayKey, PUBLIC_FRAUD_DAILY_LIMIT],
  );
  const count = firstCount(rows);
  if (count === null) return { ok: false };
  return { ok: true, remainingChecks: Math.max(0, PUBLIC_FRAUD_DAILY_LIMIT - count) };
}

export async function reserveStoreBuiltinCheck(
  storeId: string,
  dayKey = dhakaTodayKey(),
  limit: number = BUILTIN_COURIER_DAILY_LIMIT,
): Promise<
  { ok: true; remaining: number } | { ok: false }
> {
  await ensureFraudTables();
  const sql = getSql();
  const rows = await sql.query(
    `INSERT INTO store_courier_quota (store_id, day_key, count)
     VALUES ($1, $2, 1)
     ON CONFLICT (store_id, day_key)
     DO UPDATE SET count = store_courier_quota.count + 1
     WHERE store_courier_quota.count < $3
     RETURNING count`,
    [storeId, dayKey, limit],
  );
  const count = firstCount(rows);
  if (count === null) return { ok: false };
  return { ok: true, remaining: remainingBuiltinChecks(count, limit) };
}

export async function readStoreBuiltinUsed(storeId: string, dayKey = dhakaTodayKey()): Promise<number> {
  await ensureFraudTables();
  const sql = getSql();
  const rows = await sql.query(
    `SELECT count FROM store_courier_quota WHERE store_id = $1 AND day_key = $2`,
    [storeId, dayKey],
  );
  return firstCount(rows) ?? 0;
}

export async function readFreshFraudCache(phone: string): Promise<CourierSummary | null> {
  await ensureFraudTables();
  const sql = getSql();
  const rows = await sql.query(
    `SELECT payload
     FROM public_fraud_cache
     WHERE phone = $1
       AND checked_at > now() - interval '24 hours'`,
    [phone],
  );
  const row = Array.isArray(rows) ? (rows[0] as { payload?: unknown } | undefined) : undefined;
  if (!row) return null;
  const stored = asObject(row.payload);
  const raw = stored.raw ?? row.payload;
  return parseBdCourierPayload(raw);
}

export async function writeFraudCache(phone: string, payload: unknown): Promise<void> {
  await ensureFraudTables();
  const sql = getSql();
  await sql.query(
    `INSERT INTO public_fraud_cache (phone, payload, checked_at)
     VALUES ($1, $2::jsonb, now())
     ON CONFLICT (phone)
     DO UPDATE SET payload = EXCLUDED.payload, checked_at = now()`,
    [phone, JSON.stringify({ raw: payload })],
  );
}

export async function rememberFraudCache(phone: string, payload: unknown): Promise<void> {
  try {
    await writeFraudCache(phone, payload);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!/postgres:\/\/|password|DATABASE_URL/i.test(message)) console.error("fraud cache write failed");
  }
}

export function reportsFromSummary(summary: CourierSummary): FraudReport[] {
  return summary.reports ?? [];
}

export async function getCourierPlan(store: {
  id: string;
  planId: string | null;
  courierApiProvider: string;
  courierApiKey: string | null;
}): Promise<CourierPlan> {
  const mode = courierAccessMode(store.courierApiProvider, store.courierApiKey, process.env.BDCOURIER_API_KEY);
  const { courierChecksDay: limit } = await storePlanLimits(store);
  if (mode !== "builtin") {
    return { mode, limit, remaining: null };
  }
  const used = await readStoreBuiltinUsed(store.id);
  return { mode, limit, remaining: remainingBuiltinChecks(used, limit) };
}
