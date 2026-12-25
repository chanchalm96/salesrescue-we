import { connection } from "next/server";
import { extensionCors, requireExtensionStore, withCors } from "@/lib/extension";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { dhakaFromText } from "@/lib/message-parse";
import { normalizeBdPhone } from "@/lib/phone";
import { evaluateOrderRisk } from "@/lib/risk-engine";

/** Risk check from the Chrome extension: the same answer the panel's risk tab shows. */
export async function POST(request: Request) {
  await connection();
  const cors = extensionCors(request);
  try {
    const store = await requireExtensionStore(request);
    const body = await readJson(request);
    // The popup checks a newly typed key without spending one of the day's courier checks.
    if (body.ping === true) return json({ ok: true, shop: store.name }, 200, cors);
    const phone = normalizeBdPhone(textField(body.phone, 40));
    if (!phone.ok) throw new HttpError(400, "সঠিক বাংলাদেশি মোবাইল নম্বর দিন।");
    const risk = await evaluateOrderRisk({
      store,
      phoneNormalized: phone.phone,
      isDhaka: dhakaFromText(null, textField(body.address, 500) || null),
    });
    return json({ ok: true, phone: phone.phone, shop: store.name, risk }, 200, cors);
  } catch (error) {
    return withCors(toErrorResponse(error), cors);
  }
}

export function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: extensionCors(request) });
}
