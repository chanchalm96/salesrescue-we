import { connection } from "next/server";
import { json, readJson, textField, toErrorResponse } from "@/lib/http";
import { requirePluginStore } from "@/lib/plugin";
import { markWooCreated, markWooFailed } from "@/lib/woo-orders";

/** The plugin reports back on a job it picked up: the new order, or why it couldn't be made. */
export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request);
    const store = await requirePluginStore(request, body);
    const leadId = textField(body.leadId, 40);
    if (!/^[0-9a-f-]{36}$/i.test(leadId)) return json({ ok: false, error: "leadId" }, 400);
    // WordPress sends order ids as numbers.
    const asId = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? String(Math.trunc(value)) : textField(value, 40));
    const orderId = asId(body.orderId);
    if (orderId) {
      await markWooCreated(store.id, leadId, orderId, asId(body.orderNumber) || orderId);
    } else {
      await markWooFailed(store.id, leadId, textField(body.error, 300) || "WooCommerce অর্ডার বানাতে পারেনি।");
    }
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
