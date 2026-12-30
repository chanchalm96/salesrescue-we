import { connection } from "next/server";
import { json, moneyField, optionalText, readJson, textField, toErrorResponse } from "@/lib/http";
import { normalizeBdPhone } from "@/lib/phone";
import { isDhakaAddress, requirePluginStore, syncPluginOrder } from "@/lib/plugin";

/** A WooCommerce order was placed or changed status. Always answers 200 for orders we skip. */
export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request);
    const store = await requirePluginStore(request, body);
    const orderId = textField(body.orderId, 80);
    const status = textField(body.status, 40).replace(/^wc-/, "");
    if (!orderId || !status) return json({ ok: true, action: "ignored", reason: "order" });
    const phone = normalizeBdPhone(textField(body.phone, 40));
    if (!phone.ok) return json({ ok: true, action: "ignored", reason: "phone" });
    const state = textField(body.state, 40);
    const city = textField(body.city, 80);
    const address = optionalText(body.address, 500);
    const trx = optionalText(body.advanceTrxId, 40);
    const leadId = textField(body.leadId, 40);
    const result = await syncPluginOrder(store, {
      orderId,
      status,
      leadId: /^[0-9a-f-]{36}$/i.test(leadId) ? leadId : null,
      editOnly: body.edit === true || body.edit === "1",
      draft: {
        source: "woocommerce",
        customerName: optionalText(body.name, 120),
        phoneRaw: textField(body.phone, 40),
        phoneNormalized: phone.phone,
        address,
        district: optionalText(city || state, 80),
        isDhaka: isDhakaAddress(state, city, address ?? ""),
        productSummary: optionalText(body.products, 300),
        cartValue: moneyField(body.total),
        status: "ordered",
        advanceTrxId: trx,
        externalOrderId: orderId,
      },
    });
    return json({ ok: true, ...result });
  } catch (error) {
    return toErrorResponse(error);
  }
}
