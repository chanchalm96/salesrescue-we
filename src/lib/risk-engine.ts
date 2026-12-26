import "server-only";

import { decidePartialCod, type PartialCodDecision } from "@/lib/cod-decision";
import {
  BUILTIN_LIMIT_NOTICE,
  courierAccessMode,
  fetchBdCourier,
  summaryFromStoreHistory,
  UNVERIFIED_LABEL,
  type CourierSummary,
} from "@/lib/courier";
import { readFreshFraudCache, rememberFraudCache, reserveStoreBuiltinCheck } from "@/lib/courier-access";
import { storePlanLimits } from "@/lib/billing";
import { dhakaTodayKey } from "@/lib/overview-series";
import { asNumber, getSql } from "@/lib/db";
import type { StoreRecord } from "@/lib/stores";
import { EMPTY_NETWORK, safeNetworkScore, type NetworkScore } from "@/lib/network-score";

export type RiskEvaluation = PartialCodDecision & {
  blacklisted: boolean;
  courier: CourierSummary;
  /** All SalesRescue shops together (counts only). Shown next to the courier record; it does not change the decision. */
  network: NetworkScore;
};

/** IP blocks expire: many mobile buyers in Bangladesh share one carrier IP. */
const IP_BLOCK_DAYS = 7;

async function isBlacklisted(storeId: string, phone: string, ipHash?: string): Promise<boolean> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT id FROM blacklist
     WHERE store_id = $1
       AND (phone_normalized = $2
         OR ($3::text IS NOT NULL AND ip_hash = $3 AND created_at > now() - ($4::int * interval '1 day')))
     LIMIT 1`,
    [storeId, phone, ipHash ?? null, IP_BLOCK_DAYS],
  );
  return Array.isArray(rows) && rows.length > 0;
}

async function hasRecentDuplicate(storeId: string, phone: string, windowMinutes: number, excludeLeadId?: string): Promise<boolean> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT id
     FROM leads
     WHERE store_id = $1
       AND phone_normalized = $2
       AND created_at >= now() - ($4::int * interval '1 minute')
       AND ($3::uuid IS NULL OR id <> $3::uuid)
     LIMIT 1`,
    [storeId, phone, excludeLeadId ?? null, Math.min(Math.max(windowMinutes || 30, 5), 1440)],
  );
  return Array.isArray(rows) && rows.length > 0;
}

async function storeHistory(storeId: string, phone: string, excludeLeadId?: string) {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT
       COUNT(*) FILTER (WHERE status <> 'incomplete')::int AS total,
       COUNT(*) FILTER (WHERE status IN ('ordered', 'recovered') AND courier_status IS DISTINCT FROM 'cancelled')::int AS delivered,
       COUNT(*) FILTER (WHERE status = 'blocked' OR courier_status = 'cancelled')::int AS cancelled
     FROM leads
     WHERE store_id = $1
       AND phone_normalized = $2
       AND ($3::uuid IS NULL OR id <> $3::uuid)`,
    [storeId, phone, excludeLeadId ?? null],
  );
  const row = Array.isArray(rows) ? (rows[0] as Record<string, unknown> | undefined) : undefined;
  return summaryFromStoreHistory({
    total: asNumber(row?.total, 0),
    delivered: asNumber(row?.delivered, 0),
    cancelled: asNumber(row?.cancelled, 0),
  });
}

async function rememberCheck(storeId: string, phone: string, courier: CourierSummary) {
  const sql = getSql();
  await sql.query(
    `INSERT INTO courier_checks (
       store_id, phone_normalized, total_orders, delivered_orders, cancelled_orders,
       success_ratio, provider_breakdown, source
     ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)`,
    [
      storeId,
      phone,
      courier.totalOrders,
      courier.deliveredOrders,
      courier.cancelledOrders,
      courier.successRatio,
      JSON.stringify(courier.providerBreakdown),
      courier.source,
    ],
  );
}

async function resolveCourier(store: StoreRecord, phone: string, excludeLeadId?: string): Promise<CourierSummary> {
  const mode = courierAccessMode(store.courierApiProvider, store.courierApiKey, process.env.BDCOURIER_API_KEY);
  if (mode === "none") return storeHistory(store.id, phone, excludeLeadId);

  const cached = await readFreshFraudCache(phone);
  if (cached) return cached;

  if (mode === "builtin") {
    const { courierChecksDay } = await storePlanLimits(store);
    const slot = await reserveStoreBuiltinCheck(store.id, dhakaTodayKey(), courierChecksDay);
    if (!slot.ok) {
      const history = await storeHistory(store.id, phone, excludeLeadId);
      return { ...history, label: UNVERIFIED_LABEL, note: BUILTIN_LIMIT_NOTICE };
    }
  }

  const apiKey = mode === "byok" ? (store.courierApiKey as string).trim() : (process.env.BDCOURIER_API_KEY as string).trim();
  const live = await fetchBdCourier(apiKey, phone);
  if (!live.ok) {
    const history = await storeHistory(store.id, phone, excludeLeadId);
    return { ...history, label: UNVERIFIED_LABEL, note: live.error };
  }
  await rememberFraudCache(phone, live.payload);
  return live.summary;
}

export async function evaluateOrderRisk(input: {
  store: StoreRecord;
  phoneNormalized: string;
  isDhaka: boolean;
  excludeLeadId?: string;
  /** Order total, when known; lets a very risky number be asked to pay the whole order first. */
  orderTotal?: number | null;
  /** Hashed buyer IP, when the order came straight from the buyer's browser. */
  ipHash?: string;
}): Promise<RiskEvaluation> {
  const { store, phoneNormalized, isDhaka, excludeLeadId } = input;
  if (await isBlacklisted(store.id, phoneNormalized, input.ipHash)) {
    const decision = decidePartialCod({
      blacklisted: true,
      partialCodEnabled: store.partialCodEnabled,
      riskThreshold: store.riskThreshold,
      isDhaka,
      dhakaAdvance: store.dhakaAdvance,
      outsideDhakaAdvance: store.outsideDhakaAdvance,
      successRatio: null,
    });
    return {
      ...decision,
      network: await safeNetworkScore(phoneNormalized),
      blacklisted: true,
      courier: {
        source: "unverified",
        successRatio: null,
        totalOrders: 0,
        deliveredOrders: 0,
        cancelledOrders: 0,
        providerBreakdown: {},
        label: "ব্ল্যাকলিস্ট",
      },
    };
  }

  const [duplicateWarning, courier, network] = await Promise.all([
    hasRecentDuplicate(store.id, phoneNormalized, store.duplicateWindowMinutes, excludeLeadId),
    resolveCourier(store, phoneNormalized, excludeLeadId),
    safeNetworkScore(phoneNormalized),
  ]);

  const decision = decidePartialCod({
    blacklisted: false,
    partialCodEnabled: store.partialCodEnabled,
    riskThreshold: store.riskThreshold,
    isDhaka,
    dhakaAdvance: store.dhakaAdvance,
    outsideDhakaAdvance: store.outsideDhakaAdvance,
    successRatio: courier.successRatio,
    duplicateWarning,
    redThreshold: store.redThreshold,
    redAction: store.redAction,
    orderTotal: input.orderTotal ?? null,
  });

  try {
    await rememberCheck(store.id, phoneNormalized, courier);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!/postgres:\/\/|password/i.test(message)) console.error("courier check log failed");
  }

  return { ...decision, blacklisted: false, courier, network: network ?? EMPTY_NETWORK };
}
