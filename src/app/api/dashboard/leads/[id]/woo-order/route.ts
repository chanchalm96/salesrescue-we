import { connection } from "next/server";
import { audit } from "@/lib/audit";
import { requireStore } from "@/lib/auth";
import { json, toErrorResponse } from "@/lib/http";
import { requestWooOrder } from "@/lib/woo-orders";

/** "Create Woo order" on a lead. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const store = await requireStore();
    const { id } = await context.params;
    const result = await requestWooOrder(store, id);
    await audit({
      actor: { type: "store", id: store.id, label: store.name },
      action: "lead.woo_order",
      storeId: store.id,
      targetType: "lead",
      targetId: id,
      details: { state: result.state },
    }).catch(() => undefined);
    return json({ ok: true, state: result.state, lead: result.lead });
  } catch (error) {
    return toErrorResponse(error);
  }
}
