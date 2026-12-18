import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { json, toErrorResponse } from "@/lib/http";
import { dailyActivity, funnel30d, lossBreakdown30d, overviewStats, peakHours } from "@/lib/leads";
import { storeCourierLive, type StoreRecord } from "@/lib/stores";
import type { StoreHealth } from "@/lib/view-types";

function storeHealth(store: StoreRecord): StoreHealth {
  const courierLive = storeCourierLive(store);
  return {
    partialCodEnabled: store.partialCodEnabled,
    courierLive,
    smsConfigured: store.smsProvider !== "none" && Boolean(store.smsApiKey?.trim()),
    telegramConfigured: Boolean(store.telegramBotToken?.trim() && store.telegramChatId?.trim()),
    paymentNumberSet: Boolean(store.bkashNumber?.trim() || store.nagadNumber?.trim()),
  };
}

export async function GET() {
  await connection();
  try {
    const store = await requireStore();
    const [week, all, activity, funnel, hours, loss] = await Promise.all([
      overviewStats(store.id, 7),
      overviewStats(store.id, null),
      dailyActivity(store.id),
      funnel30d(store.id),
      peakHours(store.id),
      lossBreakdown30d(store.id, store.avgReturnCost),
    ]);
    const health = storeHealth(store);
    return json({
      ok: true,
      courierLive: health.courierLive,
      avgReturnCost: store.avgReturnCost,
      estimatedReturnCostSaved: week.highRisk * Math.max(0, store.avgReturnCost),
      week,
      all,
      dailyActivity: activity,
      funnel30d: funnel,
      peakHours: hours,
      loss,
      health,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
