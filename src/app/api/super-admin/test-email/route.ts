import { connection } from "next/server";
import {
  leadLimitEmail,
  passwordChangedEmail,
  paymentApprovedEmail,
  paymentReceivedEmail,
  paymentRejectedEmail,
  planEndedEmail,
  planEndingEmail,
  welcomeEmail,
} from "@/lib/account-emails";
import { adminActor, requireAdmin } from "@/lib/admin-auth";
import { audit } from "@/lib/audit";
import { resetCodeEmail } from "@/lib/email-templates";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { mailConfigured, sendMail } from "@/lib/mailer";

/** Body: { to }. Sends one sample of every account email, so the admin can check how they look. */
export async function POST(request: Request) {
  await connection();
  try {
    const admin = await requireAdmin();
    const body = await readJson(request);
    const to = textField(body.to, 160).toLowerCase() || admin.email;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new HttpError(400, "সঠিক ইমেইল দিন।");
    if (!mailConfigured()) throw new HttpError(503, "ইমেইল পাঠানোর সেটিং (SMTP) এখনো দেওয়া হয়নি।");
    const owner = { email: to, name: "নমুনা দোকান", ownerName: "নমুনা মালিক", phone: "01700000000" };
    const day = 86_400_000;
    const payment = { amount: 1490, months: 1, method: "bkash", trxId: "TEST12345", planName: "Growth" };
    const samples = [
      welcomeEmail(owner, { started: true, until: new Date(Date.now() + 14 * day).toISOString() }),
      resetCodeEmail({ code: "123456", minutes: 10, storeName: owner.name, ownerName: owner.ownerName }),
      passwordChangedEmail(owner, { how: "settings", device: "Chrome · Android" }),
      paymentReceivedEmail(owner, payment),
      paymentApprovedEmail(owner, payment, new Date(Date.now() + 30 * day).toISOString()),
      paymentRejectedEmail(owner, payment, "TrxID মেলেনি"),
      planEndingEmail(owner, { trial: true, daysLeft: 3, paidUntil: new Date(Date.now() + 3 * day).toISOString() }),
      planEndedEmail(owner, { trial: true, graceDays: 2 }),
      leadLimitEmail(owner, { used: 85, limit: 100, full: false, trial: false }),
    ];
    let sent = 0;
    for (const mail of samples) {
      await sendMail({ to, ...mail, subject: `[নমুনা] ${mail.subject}` });
      sent += 1;
    }
    await audit({ actor: adminActor(admin), action: "email.test", targetType: "email", details: { sent }, request });
    return json({ ok: true, sent, to });
  } catch (error) {
    return toErrorResponse(error);
  }
}
