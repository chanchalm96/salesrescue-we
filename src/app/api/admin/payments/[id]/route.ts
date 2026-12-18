import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { reviewPayment } from "@/lib/billing";
import { HttpError, json, optionalText, readJson, toErrorResponse } from "@/lib/http";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Approve (extends the shop's paid period) or reject a reported bKash/Nagad payment. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    await requireAdmin();
    const { id } = await context.params;
    if (!UUID.test(id)) throw new HttpError(404, "পেমেন্ট পাওয়া যায়নি।");
    const body = await readJson(request);
    const action = body.action === "approve" ? "approve" : body.action === "reject" ? "reject" : null;
    if (!action) throw new HttpError(400, "অনুমোদন না বাতিল, বেছে নিন।");
    const payment = await reviewPayment(id, action, optionalText(body.note, 300));
    return json({ ok: true, payment });
  } catch (error) {
    return toErrorResponse(error);
  }
}
