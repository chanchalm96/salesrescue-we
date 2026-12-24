import { connection } from "next/server";
import { requireOwner } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { json, toErrorResponse } from "@/lib/http";
import { PLUGIN_VERSION, PLUGIN_ZIP_PATH } from "@/lib/plugin";

/** Whether this shop's WordPress plugin has talked to us, and which version it runs. */
export async function GET() {
  await connection();
  try {
    const store = await requireOwner();
    const rows = await getSql().query(`SELECT plugin_version, plugin_seen_at FROM stores WHERE id = $1`, [store.id]);
    const row = (rows[0] ?? {}) as { plugin_version?: string | null; plugin_seen_at?: string | null };
    return json({
      ok: true,
      latest: PLUGIN_VERSION,
      download: PLUGIN_ZIP_PATH,
      version: row.plugin_version ?? null,
      seenAt: row.plugin_seen_at ? new Date(String(row.plugin_seen_at)).toISOString() : null,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
