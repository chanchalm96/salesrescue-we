import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { hasFeature, storeLeadUsage, storePlanLimits } from "@/lib/billing";
import { json, toErrorResponse } from "@/lib/http";
import { dailyActivity, funnel30d, lossBreakdown30d, overviewStats, peakHours } from "@/lib/leads";
import { setupSteps } from "@/lib/setup-steps";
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
    const store = await requireOwner();
    const limits = await storePlanLimits(store);
    const lossAllowed = hasFeature(limits, "loss_report");
    const [week, month, all, activity, funnel, hours, loss, usage, setup] = await Promise.all([
      overviewStats(store.id, 7),
      overviewStats(store.id, 30),
      overviewStats(store.id, null),
      dailyActivity(store.id),
      funnel30d(store.id),
      peakHours(store.id),
      lossAllowed ? lossBreakdown30d(store.id, store.avgReturnCost) : Promise.resolve(null),
      storeLeadUsage(store),
      setupSteps(store),
    ]);
    const health = storeHealth(store);
    return json({
      ok: true,
      courierLive: health.courierLive,
      avgReturnCost: store.avgReturnCost,
      estimatedReturnCostSaved: week.highRisk * Math.max(0, store.avgReturnCost),
      week,
      all,
      // What the tool brought back in the last 30 days, set against what it costs.
      value30d: {
        recoveredValue: month.recoveredValue,
        recovered: month.recovered,
        returnSaved: month.highRisk * Math.max(0, store.avgReturnCost),
        highRisk: month.highRisk,
        planPrice: limits.plan && !limits.plan.isTrial ? limits.plan.priceMonthly : 0,
      },
      dailyActivity: activity,
      funnel30d: funnel,
      peakHours: hours,
      loss,
      lossLocked: !lossAllowed,
      usage: { leadsUsed: usage.leadsUsed, leadLimit: usage.leadLimit, period: usage.periodLabel },
      health,
      setup,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
