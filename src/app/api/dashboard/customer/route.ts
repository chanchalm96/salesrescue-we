import { connection } from "next/server";
import { requireStore } from "@/lib/auth";
import { HttpError, json, textField, toErrorResponse } from "@/lib/http";
import { customerHistory } from "@/lib/leads";
import { normalizeBdPhone } from "@/lib/phone";

/** One customer's full history at this shop, looked up by phone number. */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const phone = normalizeBdPhone(textField(new URL(request.url).searchParams.get("phone"), 30));
    if (!phone.ok) throw new HttpError(400, "সঠিক বাংলাদেশি মোবাইল নম্বর দিন।");
    return json({ ok: true, customer: await customerHistory(store.id, phone.phone) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
