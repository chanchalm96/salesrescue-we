import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { listAuditLogs } from "@/lib/audit";
import { json, toErrorResponse } from "@/lib/http";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTION_PREFIX = /^[a-z_.]{1,40}$/;

export async function GET(request: Request) {
  await connection();
  try {
    await requireAdmin();
    const params = new URL(request.url).searchParams;
    const storeId = params.get("store") ?? "";
    const action = params.get("action") ?? "";
    const logs = await listAuditLogs({
      storeId: UUID.test(storeId) ? storeId : undefined,
      action: ACTION_PREFIX.test(action) ? action : undefined,
      limit: 300,
    });
    return json({ ok: true, logs });
  } catch (error) {
    return toErrorResponse(error);
  }
}
