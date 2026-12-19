import { connection } from "next/server";
import { storePlanLimits } from "@/lib/billing";
import { json, readJson, toErrorResponse } from "@/lib/http";
import { PLUGIN_VERSION, requirePluginStore, storeActive } from "@/lib/plugin";

/** The plugin's "Test connection": who the key belongs to and what the plugin should do. */
export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request).catch(() => ({}));
    const store = await requirePluginStore(request, body);
    const limits = await storePlanLimits(store);
    return json({
      ok: true,
      latestVersion: PLUGIN_VERSION,
      store: {
        name: store.name,
        plan: limits.plan?.name ?? null,
        active: storeActive(store),
        paidUntil: store.paidUntil,
        partialCodEnabled: store.partialCodEnabled,
        dhakaAdvance: store.dhakaAdvance,
        outsideDhakaAdvance: store.outsideDhakaAdvance,
        bkashNumber: store.bkashNumber,
        nagadNumber: store.nagadNumber,
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
