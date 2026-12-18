import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { listPayments, type PaymentStatus } from "@/lib/billing";
import { json, toErrorResponse } from "@/lib/http";

export async function GET(request: Request) {
  await connection();
  try {
    await requireAdmin();
    const params = new URL(request.url).searchParams;
    const raw = params.get("status");
    const status: PaymentStatus | null = raw === "pending" || raw === "approved" || raw === "rejected" ? raw : null;
    const storeId = params.get("storeId");
    const payments = await listPayments({
      status,
      storeId: storeId && /^[0-9a-f-]{36}$/i.test(storeId) ? storeId : undefined,
      limit: 300,
    });
    return json({ ok: true, payments });
  } catch (error) {
    return toErrorResponse(error);
  }
}
