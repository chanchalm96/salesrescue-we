import { connection } from "next/server";
import { json, readJson, toErrorResponse } from "@/lib/http";
import { requirePluginStore } from "@/lib/plugin";
import { pendingWooJobs } from "@/lib/woo-orders";

/** The plugin's regular check-in: orders the shop asked for that the push couldn't deliver. */
export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request).catch(() => ({}));
    const store = await requirePluginStore(request, body);
    return json({ ok: true, jobs: await pendingWooJobs(store.id) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
