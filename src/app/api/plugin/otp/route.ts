import { connection } from "next/server";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { verifyOrderOtp, sendOrderOtp } from "@/lib/order-otp";
import { normalizeBdPhone } from "@/lib/phone";
import { requirePluginStore } from "@/lib/plugin";

/**
 * SMS code for a risky number at the WooCommerce checkout.
 * No code in the body: send one (at most one a minute). With a code: check it.
 * Errors come back as `{ error }` with a Bangla message the plugin shows to the buyer.
 */
export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request);
    const store = await requirePluginStore(request, body);
    const phone = normalizeBdPhone(textField(body.phone, 40));
    if (!phone.ok) throw new HttpError(400, "সঠিক মোবাইল নম্বর দিন।");
    const code = textField(body.code, 12);
    if (code) {
      await verifyOrderOtp(store.id, phone.phone, code);
      return json({ ok: true, verified: true });
    }
    const { sent } = await sendOrderOtp(store, phone.phone);
    return json({ ok: true, sent });
  } catch (error) {
    return toErrorResponse(error, false, "customer");
  }
}
