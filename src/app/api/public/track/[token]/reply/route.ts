import { connection } from "next/server";
import { answerDeliveryProblem } from "@/lib/buyer-reply";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";

/** The buyer's answer to a failed delivery, from the tracking page. */
export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  await connection();
  try {
    const { token } = await context.params;
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(token)) throw new HttpError(404, "পাওয়া যায়নি।");
    const body = await readJson(request);
    const choice = textField(body.choice, 20);
    if (choice !== "retry" && choice !== "later" && choice !== "address" && choice !== "cancelled") throw new HttpError(400, "একটা বেছে নিন।");
    const note = textField(body.note, 300) || null;
    const ok = await answerDeliveryProblem(token, choice, note);
    if (!ok) throw new HttpError(409, "এই পার্সেলে এখন উত্তর দেওয়া যাচ্ছে না। দোকানে কল করুন।");
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error, false, "customer");
  }
}
