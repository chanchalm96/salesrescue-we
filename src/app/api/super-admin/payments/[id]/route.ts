import { connection } from "next/server";
import { adminActor, requireAdmin } from "@/lib/admin-auth";
import { paymentApprovedEmail, paymentRejectedEmail, sendOwnerEmail } from "@/lib/account-emails";
import { audit } from "@/lib/audit";
import { findStoreById } from "@/lib/stores";
import { reviewPayment } from "@/lib/billing";
import { HttpError, json, optionalText, readJson, toErrorResponse } from "@/lib/http";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Approve (extends the shop's paid period) or reject a reported bKash/Nagad payment. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    if (!UUID.test(id)) throw new HttpError(404, "পেমেন্ট পাওয়া যায়নি।");
    const body = await readJson(request);
    const action = body.action === "approve" ? "approve" : body.action === "reject" ? "reject" : null;
    if (!action) throw new HttpError(400, "অনুমোদন না বাতিল, বেছে নিন।");
    const note = optionalText(body.note, 300);
    const payment = await reviewPayment(id, action, note);
    const owner = payment ? await findStoreById(payment.storeId) : null;
    if (payment && owner) {
      sendOwnerEmail(owner, action === "approve" ? paymentApprovedEmail(owner, payment, owner.paidUntil) : paymentRejectedEmail(owner, payment, note));
    }
    await audit({
      actor: adminActor(admin),
      action: `payment.${action}`,
      storeId: payment?.storeId ?? null,
      targetType: "payment",
      targetId: id,
      details: { amount: payment?.amount, months: payment?.months, method: payment?.method, trxId: payment?.trxId },
      request,
    });
    return json({ ok: true, payment });
  } catch (error) {
    return toErrorResponse(error);
  }
}
