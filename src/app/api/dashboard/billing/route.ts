import { connection } from "next/server";
import { paymentReceivedEmail, sendOwnerEmail } from "@/lib/account-emails";
import { requireStore } from "@/lib/auth";
import {
  findPlan,
  getPaymentSettings,
  listPayments,
  listPlans,
  PAYMENT_METHODS,
  storeAccess,
  storeLeadUsage,
  storePlanLimits,
  submitPayment,
  TRIAL_DAYS,
  type PaymentMethod,
  type PaymentRecord,
} from "@/lib/billing";
import { readStoreBuiltinUsed } from "@/lib/courier-access";
import { cleanPromoCode } from "@/lib/promo";
import { HttpError, intField, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { normalizeBdPhone } from "@/lib/phone";
import { sendTelegramMessage } from "@/lib/telegram";

/** Payments as the shop sees them (no admin-only fields). */
function forShop(payment: PaymentRecord) {
  return {
    id: payment.id,
    planName: payment.planName,
    amount: payment.amount,
    months: payment.months,
    method: payment.method,
    trxId: payment.trxId,
    status: payment.status,
    note: payment.note,
    promoCode: payment.promoCode,
    discount: payment.discount,
    createdAt: payment.createdAt,
  };
}

export async function GET() {
  await connection();
  try {
    const store = await requireStore();
    const [plans, payment, payments, currentPlan, limits, usage, courierUsed] = await Promise.all([
      listPlans(true),
      getPaymentSettings(),
      listPayments({ storeId: store.id, limit: 20 }),
      store.planId ? findPlan(store.planId) : Promise.resolve(null),
      storePlanLimits(store),
      storeLeadUsage(store),
      readStoreBuiltinUsed(store.id).catch(() => 0),
    ]);
    return json({
      ok: true,
      access: { ...storeAccess(store), trial: store.onTrial, planName: store.planName },
      trialDays: TRIAL_DAYS,
      usage: {
        leadsUsed: usage.leadsUsed,
        leadLimit: usage.leadLimit,
        period: usage.periodLabel,
        courierUsed,
        courierLimit: limits.courierChecksDay,
        features: limits.features,
      },
      currentPlan,
      plans,
      payment,
      payments: payments.map(forShop),
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** The shop reports a bKash/Nagad payment with its TrxID; the admin approves it from the admin panel. */
export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    if (store.impersonatedBy) throw new HttpError(403, "Super Admin হিসেবে দেখার সময় পেমেন্ট জমা দেওয়া যায় না।");
    const body = await readJson(request);
    const method = textField(body.method, 20);
    if (!PAYMENT_METHODS.includes(method as PaymentMethod)) throw new HttpError(400, "bKash না Nagad, বেছে নিন।");
    const trxId = textField(body.trxId, 40).toUpperCase();
    if (!/^[A-Z0-9]{6,30}$/.test(trxId)) throw new HttpError(400, "সঠিক TrxID দিন।");
    const sender = normalizeBdPhone(textField(body.senderPhone, 30));
    if (!sender.ok) throw new HttpError(400, "যে নম্বর থেকে টাকা পাঠিয়েছেন, সেটা দিন।");
    const payment = await submitPayment(store, {
      planId: textField(body.planId, 40),
      months: intField(body.months, 1, 1, 12),
      method: method as PaymentMethod,
      trxId,
      senderPhone: sender.phone,
      promoCode: cleanPromoCode(body.promoCode) || undefined,
    });
    sendOwnerEmail(store, paymentReceivedEmail(store, payment));
    const token = process.env.ADMIN_TELEGRAM_BOT_TOKEN ?? "";
    const chatId = process.env.ADMIN_TELEGRAM_CHAT_ID ?? "";
    if (token && chatId) {
      await sendTelegramMessage(
        token,
        chatId,
        `নতুন পেমেন্ট যাচাই বাকি\nদোকান: ${store.name}\n${method === "bkash" ? "bKash" : "Nagad"}: ৳${payment.amount} (${payment.months} মাস)${payment.promoCode ? `\nপ্রোমো: ${payment.promoCode} (−৳${payment.discount})` : ""}\nTrxID: ${trxId}\nপ্রেরক: ${sender.phone}`,
      ).catch(() => undefined);
    }
    return json({ ok: true, payment: forShop(payment) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
