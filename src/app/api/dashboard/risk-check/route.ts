import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { requireServedStore } from "@/lib/billing";
import { getCourierPlan } from "@/lib/courier-access";
import { HttpError, boolField, json, readJson, toErrorResponse } from "@/lib/http";
import { normalizeBdPhone } from "@/lib/phone";
import { evaluateOrderRisk } from "@/lib/risk-engine";

export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    requireServedStore(store);
    const body = await readJson(request);
    const phone = normalizeBdPhone(typeof body.phone === "string" ? body.phone : "");
    if (!phone.ok) throw new HttpError(400, "সঠিক বাংলাদেশি মোবাইল নম্বর দিন।");
    const risk = await evaluateOrderRisk({
      store,
      phoneNormalized: phone.phone,
      isDhaka: boolField(body.isDhaka, true),
    });
    const courierPlan = await getCourierPlan(store);
    return json({ ok: true, phone: phone.phone, risk, courierPlan });
  } catch (error) {
    return toErrorResponse(error);
  }
}
