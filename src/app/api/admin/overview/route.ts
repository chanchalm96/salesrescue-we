import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { adminOverview, listDemoRequests } from "@/lib/admin-stores";
import { listPayments } from "@/lib/billing";
import { json, toErrorResponse } from "@/lib/http";

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    const [overview, pending, demoRequests] = await Promise.all([
      adminOverview(),
      listPayments({ status: "pending", limit: 20 }),
      listDemoRequests(),
    ]);
    return json({ ok: true, overview, pending, demoRequests });
  } catch (error) {
    return toErrorResponse(error);
  }
}
