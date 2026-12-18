import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { json, toErrorResponse } from "@/lib/http";
import { overviewStats } from "@/lib/leads";

export async function GET() {
  await connection();
  try {
    const store = await requireStore();
    const [week, all] = await Promise.all([overviewStats(store.id, 7), overviewStats(store.id, null)]);
    return json({
      ok: true,
      courierLive: store.courierApiProvider === "bdcourier" && Boolean(store.courierApiKey),
      avgReturnCost: store.avgReturnCost,
      estimatedReturnCostSaved: week.highRisk * Math.max(0, store.avgReturnCost),
      week,
      all,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
