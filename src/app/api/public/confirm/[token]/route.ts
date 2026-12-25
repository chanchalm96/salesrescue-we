import { connection } from "next/server";
import { answerConfirm } from "@/lib/buyer-reply";
import { HttpError, json, readJson, toErrorResponse } from "@/lib/http";

/** The buyer confirms or cancels a new order from the SMS link. */
export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  await connection();
  try {
    const { token } = await context.params;
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(token)) throw new HttpError(404, "পাওয়া যায়নি।");
    const body = await readJson(request);
    const choice = body.choice === "cancelled" ? "cancelled" : body.choice === "confirmed" ? "confirmed" : null;
    if (!choice) throw new HttpError(400, "একটা বেছে নিন।");
    await answerConfirm(token, choice);
    return json({ ok: true, choice });
  } catch (error) {
    return toErrorResponse(error, false, "customer");
  }
}
