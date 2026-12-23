import "server-only";

import { after } from "next/server";
import { brandedEmail, BRAND, bnDigits, detailRows, escapeHtml, FONT, highlightBox, progressSteps } from "@/lib/email-templates";
import { mailConfigured, sendMail } from "@/lib/mailer";
import { SITE_URL } from "@/lib/seo";

/**
 * Account emails to shop owners: welcome, password changed, payments, plan reminders, limits.
 * All share the branded frame. Sending never blocks or breaks the request that caused it.
 */

type Owner = { email: string; name: string; ownerName?: string | null };
type Mail = { subject: string; text: string; html: string };

const DASHBOARD = `${SITE_URL}/dashboard`;
const BILLING = `${SITE_URL}/dashboard?tab=billing`;

export function bnDate(value: string | Date | null | undefined): string {
  if (!value) return "";
  return new Intl.DateTimeFormat("bn-BD", { timeZone: "Asia/Dhaka", day: "numeric", month: "long", year: "numeric" }).format(new Date(value));
}

function bnDateTime(value: Date): string {
  return new Intl.DateTimeFormat("bn-BD", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
}

const taka = (amount: number) => `৳${bnDigits(amount.toLocaleString("en-IN"))}`;
const hello = (owner: Owner) => (owner.ownerName ? `হ্যালো ${escapeHtml(owner.ownerName)},` : "হ্যালো,");
const strong = (value: string) => `<strong style="color:${BRAND.ink}">${escapeHtml(value)}</strong>`;
const plain = (owner: Owner) => (owner.ownerName ? `হ্যালো ${owner.ownerName},` : "হ্যালো,");
const footerText = `\n\nSalesRescue · ${SITE_URL}`;

/** Sends after the response is out; a mail failure is logged, never shown to the user. */
export function sendOwnerEmail(owner: Pick<Owner, "email">, mail: Mail) {
  if (!mailConfigured() || !owner.email) return;
  const run = async () => {
    try {
      await sendMail({ to: owner.email, ...mail });
    } catch (error) {
      console.error("account email failed", mail.subject, error instanceof Error ? error.message : error);
    }
  };
  try {
    after(run);
  } catch {
    void run();
  }
}

/** Short device name from a user agent, for security emails. */
export function deviceLabel(userAgent: string | null): string {
  const ua = userAgent ?? "";
  const os = /android/i.test(ua) ? "Android" : /iphone|ipad/i.test(ua) ? "iPhone" : /windows/i.test(ua) ? "Windows" : /mac os/i.test(ua) ? "Mac" : /linux/i.test(ua) ? "Linux" : "";
  const app = /; wv\)|SalesRescueApp/i.test(ua) ? "SalesRescue অ্যাপ" : /edg\//i.test(ua) ? "Edge" : /chrome\//i.test(ua) ? "Chrome" : /firefox\//i.test(ua) ? "Firefox" : /safari\//i.test(ua) ? "Safari" : "";
  return [app, os].filter(Boolean).join(" · ") || "অজানা ডিভাইস";
}

export function welcomeEmail(owner: Owner & { phone?: string | null }, trial: { started: boolean; until?: string | null }): Mail {
  const rows = [
    { label: "দোকান", value: escapeHtml(owner.name) },
    { label: "লগইন ইমেইল", value: escapeHtml(owner.email) },
    ...(owner.phone ? [{ label: "মোবাইল (এটা দিয়েও লগইন হয়)", value: escapeHtml(owner.phone) }] : []),
    {
      label: "প্যাকেজ",
      value: trial.started ? `১৪ দিনের ফ্রি ট্রায়াল${trial.until ? `<br><span style="font-weight:500;color:${BRAND.muted}">শেষ ${bnDate(trial.until)}</span>` : ""}` : "প্যাকেজ বেছে নিন",
    },
  ];
  return brandedEmail({
    subject: `SalesRescue-এ স্বাগতম, ${owner.name}!`,
    preheader: "অ্যাকাউন্ট তৈরি হয়েছে। ৩ ধাপে হারানো অর্ডার ফেরানো শুরু করুন।",
    label: "স্বাগতম",
    title: "আপনার অ্যাকাউন্ট তৈরি হয়েছে 🎉",
    greeting: hello(owner),
    intro: trial.started
      ? `${strong(owner.name)} এখন SalesRescue-এ। ১৪ দিন সব ফিচার ফ্রি, কোনো কার্ড লাগবে না।`
      : `${strong(owner.name)} এখন SalesRescue-এ। ড্যাশবোর্ডের বিলিং থেকে একটা প্যাকেজ বেছে নিলেই শুরু।`,
    blocks: [
      detailRows(rows),
      progressSteps("শুরু করতে ৩টা ধাপ", [
        { label: "অ্যাকাউন্ট খোলা", state: "done" },
        { label: "সাইটে প্লাগইন বা কোড লাগান", state: "current" },
        { label: "প্রথম অর্ডার উদ্ধার", state: "next" },
      ]),
    ],
    button: { label: "ড্যাশবোর্ড খুলুন", url: DASHBOARD },
    note: "💡 WooCommerce হলে আমাদের প্লাগইন ইনস্টল করে API key বসালেই হয়ে যায়। Facebook পেজ হলে ড্যাশবোর্ডের লিড ট্যাবে আপনার অর্ডার লিংক পাবেন। কোথাও আটকালে এই ইমেইলের উত্তর দিন, আমরা সাহায্য করব।",
    english: "Welcome to SalesRescue. Your account is ready; open the dashboard to connect your shop.",
    text: `${plain(owner)}\n\n${owner.name} এখন SalesRescue-এ।${trial.started ? " ১৪ দিন সব ফিচার ফ্রি।" : ""}\nলগইন ইমেইল: ${owner.email}\nড্যাশবোর্ড: ${DASHBOARD}${footerText}`,
  });
}

export function passwordChangedEmail(owner: Owner, input: { how: "reset" | "settings" | "admin"; device?: string }): Mail {
  const when = bnDateTime(new Date());
  const how = input.how === "reset" ? "কোড দিয়ে রিসেট" : input.how === "settings" ? "ড্যাশবোর্ডের সেটিংস থেকে" : "SalesRescue সাপোর্ট টিম";
  return brandedEmail({
    subject: "আপনার SalesRescue পাসওয়ার্ড বদলানো হয়েছে",
    preheader: `${owner.name}-এর পাসওয়ার্ড ${when}-এ বদলানো হয়েছে।`,
    label: "নিরাপত্তা",
    title: "পাসওয়ার্ড বদলানো হয়েছে",
    greeting: hello(owner),
    intro: `${strong(owner.name)}-এর লগইন পাসওয়ার্ড এইমাত্র বদলানো হয়েছে। নিরাপত্তার জন্য অন্য সব ডিভাইস থেকে লগআউট করে দেওয়া হয়েছে।`,
    blocks: [
      highlightBox({ value: "✓ নতুন পাসওয়ার্ড চালু", caption: "এখন থেকে নতুন পাসওয়ার্ড দিয়ে লগইন করবেন" }),
      detailRows([
        { label: "সময়", value: when },
        { label: "কীভাবে", value: how },
        ...(input.device ? [{ label: "ডিভাইস", value: escapeHtml(input.device) }] : []),
      ]),
    ],
    note: `⚠️ <strong style="color:#334155">এটা আপনি করেননি?</strong> এখনই <a href="${SITE_URL}/forgot-password?id=${encodeURIComponent(owner.email)}" style="color:${BRAND.teal};font-weight:700">পাসওয়ার্ড রিসেট করুন</a> আর এই ইমেইলের উত্তরে আমাদের জানান।`,
    english: "Your SalesRescue password was changed. If this wasn't you, reset it right away.",
    text: `${plain(owner)}\n\n${owner.name}-এর পাসওয়ার্ড ${when}-এ বদলানো হয়েছে (${how})।\nআপনি না করলে এখনই রিসেট করুন: ${SITE_URL}/forgot-password${footerText}`,
  });
}

type PaymentInfo = { amount: number; months: number; method: string; trxId: string | null; planName: string | null };

function paymentRows(payment: PaymentInfo) {
  return [
    { label: "প্যাকেজ", value: escapeHtml(payment.planName ?? "—") },
    { label: "মেয়াদ", value: `${bnDigits(payment.months)} মাস` },
    { label: "টাকা", value: taka(payment.amount) },
    { label: "মাধ্যম", value: escapeHtml(payment.method === "nagad" ? "Nagad" : payment.method === "bkash" ? "bKash" : payment.method) },
    ...(payment.trxId ? [{ label: "TrxID", value: escapeHtml(payment.trxId) }] : []),
  ];
}

export function paymentReceivedEmail(owner: Owner, payment: PaymentInfo): Mail {
  return brandedEmail({
    subject: `পেমেন্ট পেয়েছি: ${taka(payment.amount)} যাচাই হচ্ছে`,
    preheader: "আপনার পেমেন্টের তথ্য পেয়েছি, যাচাই হলেই প্যাকেজ চালু হবে।",
    label: "পেমেন্ট",
    title: "পেমেন্টের তথ্য পেয়েছি",
    greeting: hello(owner),
    intro: "ধন্যবাদ! আমরা লেনদেনটা মিলিয়ে দেখছি। সাধারণত কয়েক ঘণ্টার মধ্যে প্যাকেজ চালু হয়ে যায়, হলে আবার ইমেইল পাবেন।",
    blocks: [
      highlightBox({ value: taka(payment.amount), caption: "⏳ যাচাই হচ্ছে", tone: "amber" }),
      progressSteps("পেমেন্টের অবস্থা", [
        { label: "তথ্য জমা", state: "done" },
        { label: "যাচাই হচ্ছে", state: "current" },
        { label: "প্যাকেজ চালু", state: "next" },
      ]),
      detailRows(paymentRows(payment)),
    ],
    button: { label: "বিলিং দেখুন", url: BILLING },
    english: "We received your payment details and are verifying them. You'll get another email once your plan is active.",
    text: `${plain(owner)}\n\n${taka(payment.amount)} পেমেন্টের তথ্য পেয়েছি (TrxID ${payment.trxId ?? "—"})। যাচাই হলে প্যাকেজ চালু হবে।${footerText}`,
  });
}

export function paymentApprovedEmail(owner: Owner, payment: PaymentInfo, paidUntil: string | null): Mail {
  return brandedEmail({
    subject: `প্যাকেজ চালু হয়েছে: ${payment.planName ?? "SalesRescue"}`,
    preheader: `পেমেন্ট যাচাই হয়েছে। ${paidUntil ? `${bnDate(paidUntil)} পর্যন্ত চালু।` : ""}`,
    label: "পেমেন্ট সফল",
    title: "আপনার প্যাকেজ চালু হয়েছে ✓",
    greeting: hello(owner),
    intro: `${strong(owner.name)}-এর পেমেন্ট যাচাই হয়েছে। সব ফিচার এখন চালু, ধন্যবাদ SalesRescue-এর সাথে থাকার জন্য।`,
    blocks: [
      highlightBox({ value: taka(payment.amount), caption: paidUntil ? `✓ ${bnDate(paidUntil)} পর্যন্ত চালু` : "✓ পেমেন্ট সফল" }),
      progressSteps("পেমেন্টের অবস্থা", [
        { label: "তথ্য জমা", state: "done" },
        { label: "যাচাই হয়েছে", state: "done" },
        { label: "প্যাকেজ চালু", state: "done" },
      ]),
      detailRows(paymentRows(payment)),
    ],
    button: { label: "ড্যাশবোর্ড খুলুন", url: DASHBOARD },
    english: `Your payment was verified and your plan is active${paidUntil ? ` until ${new Date(paidUntil).toDateString()}` : ""}.`,
    text: `${plain(owner)}\n\nপেমেন্ট যাচাই হয়েছে, প্যাকেজ চালু${paidUntil ? `, ${bnDate(paidUntil)} পর্যন্ত` : ""}।${footerText}`,
  });
}

export function paymentRejectedEmail(owner: Owner, payment: PaymentInfo, note: string | null): Mail {
  return brandedEmail({
    subject: "পেমেন্ট মেলানো যায়নি",
    preheader: "আপনার পেমেন্টের তথ্য মেলেনি। একবার দেখে আবার জমা দিন।",
    label: "পেমেন্ট",
    title: "পেমেন্ট মেলানো যায়নি",
    greeting: hello(owner),
    intro: "দুঃখিত, আপনার দেওয়া TrxID বা টাকার পরিমাণ আমাদের হিসাবের সাথে মেলেনি। তথ্যগুলো একবার দেখে আবার জমা দিন।",
    blocks: [
      highlightBox({ value: taka(payment.amount), caption: note ? `কারণ: ${escapeHtml(note)}` : "✕ যাচাই হয়নি", tone: "red" }),
      detailRows(paymentRows(payment)),
    ],
    button: { label: "আবার জমা দিন", url: BILLING },
    note: "টাকা কেটে গেছে কিন্তু মেলেনি? চিন্তা করবেন না, এই ইমেইলের উত্তরে জানান, আমরা দেখে দেব।",
    english: "We couldn't match your payment. Please check the details and submit again.",
    text: `${plain(owner)}\n\n${taka(payment.amount)} পেমেন্ট মেলানো যায়নি।${note ? ` কারণ: ${note}` : ""}\nআবার জমা দিন: ${BILLING}${footerText}`,
  });
}

export function planEndingEmail(owner: Owner, input: { trial: boolean; daysLeft: number; paidUntil: string }): Mail {
  const what = input.trial ? "ফ্রি ট্রায়াল" : "প্যাকেজ";
  const days = input.daysLeft <= 1 ? "আগামীকাল" : `${bnDigits(input.daysLeft)} দিন পর`;
  return brandedEmail({
    subject: `আপনার ${what} ${days} শেষ হবে`,
    preheader: `${bnDate(input.paidUntil)}-এ শেষ। চালু রাখতে এখনই রিনিউ করুন।`,
    label: input.trial ? "ট্রায়াল" : "রিনিউ",
    title: `${what} ${days} শেষ হবে`,
    greeting: hello(owner),
    intro: `${strong(owner.name)}-এর ${what} ${bnDate(input.paidUntil)}-এ শেষ হচ্ছে। এরপর অসম্পূর্ণ অর্ডারের SMS আর ঝুঁকি যাচাই থেমে যাবে। চালু রাখতে একটা প্যাকেজ বেছে নিন।`,
    blocks: [highlightBox({ value: input.daysLeft <= 1 ? "১ দিন বাকি" : `${bnDigits(input.daysLeft)} দিন বাকি`, caption: `শেষ ${bnDate(input.paidUntil)}`, tone: "amber" })],
    button: { label: input.trial ? "প্যাকেজ বেছে নিন" : "রিনিউ করুন", url: BILLING },
    note: "bKash বা Nagad-এ পাঠিয়ে TrxID দিলেই হয়। আপনার সব লিড আর সেটিংস যেমন আছে তেমনই থাকবে।",
    english: `Your SalesRescue ${input.trial ? "trial" : "plan"} ends on ${new Date(input.paidUntil).toDateString()}. Renew to keep recovering orders.`,
    text: `${plain(owner)}\n\n${owner.name}-এর ${what} ${bnDate(input.paidUntil)}-এ শেষ হবে। রিনিউ: ${BILLING}${footerText}`,
  });
}

export function planEndedEmail(owner: Owner, input: { trial: boolean; graceDays: number }): Mail {
  const what = input.trial ? "ফ্রি ট্রায়াল" : "প্যাকেজ";
  return brandedEmail({
    subject: `আপনার ${what} শেষ হয়েছে`,
    preheader: `আর ${bnDigits(input.graceDays)} দিন সব চালু থাকবে, এর মধ্যে রিনিউ করুন।`,
    label: "মেয়াদ শেষ",
    title: `${what} শেষ হয়েছে`,
    greeting: hello(owner),
    intro: `${strong(owner.name)}-এর ${what}ের মেয়াদ শেষ। আপনার সুবিধার জন্য আরও ${bnDigits(input.graceDays)} দিন সব চালু রাখছি, এর মধ্যে রিনিউ না হলে ড্যাশবোর্ড বন্ধ হয়ে যাবে।`,
    blocks: [highlightBox({ value: `${bnDigits(input.graceDays)} দিন সময়`, caption: "এর মধ্যে রিনিউ করুন", tone: "red" })],
    button: { label: "এখনই রিনিউ করুন", url: BILLING },
    note: "রিনিউ করলেই সব আগের মতো চলবে। আপনার কোনো তথ্য মুছবে না।",
    english: `Your SalesRescue ${input.trial ? "trial" : "plan"} has ended. Everything keeps working for ${input.graceDays} more days; renew to avoid interruption.`,
    text: `${plain(owner)}\n\n${owner.name}-এর ${what} শেষ। আরও ${input.graceDays} দিন চালু থাকবে। রিনিউ: ${BILLING}${footerText}`,
  });
}

export function leadLimitEmail(owner: Owner, input: { used: number; limit: number; full: boolean; trial: boolean }): Mail {
  const pct = Math.min(100, Math.round((input.used / Math.max(input.limit, 1)) * 100));
  const period = input.trial ? "ট্রায়ালের" : "এই মাসের";
  return brandedEmail({
    subject: input.full ? `${period} লিড লিমিট শেষ` : `${period} লিড লিমিটের ${bnDigits(pct)}% ব্যবহার হয়েছে`,
    preheader: `${bnDigits(input.used)} / ${bnDigits(input.limit)} লিড ব্যবহার হয়েছে।`,
    label: "ব্যবহার",
    title: input.full ? "লিড লিমিট শেষ হয়ে গেছে" : "লিড লিমিট প্রায় শেষ",
    greeting: hello(owner),
    intro: input.full
      ? `${strong(owner.name)}-এর ${period} সব লিড ব্যবহার হয়ে গেছে। নতুন অসম্পূর্ণ অর্ডার আর ধরা পড়বে না। বড় প্যাকেজ নিলে সাথে সাথে চালু হবে।`
      : `${strong(owner.name)}-এর ${period} লিড প্রায় শেষ। লিমিট শেষ হলে নতুন অর্ডার ধরা থেমে যাবে, তাই আগেই বড় প্যাকেজ দেখে রাখুন।`,
    blocks: [
      highlightBox({
        value: `${bnDigits(input.used)} / ${bnDigits(input.limit)}`,
        caption: `${bnDigits(pct)}% লিড ব্যবহার হয়েছে`,
        tone: input.full ? "red" : "amber",
      }),
    ],
    button: { label: "প্যাকেজ আপগ্রেড করুন", url: BILLING },
    english: `You've used ${input.used} of ${input.limit} leads${input.full ? "; new leads are paused" : ""}. Upgrade to keep capturing orders.`,
    text: `${plain(owner)}\n\n${input.used} / ${input.limit} লিড ব্যবহার হয়েছে।${input.full ? " নতুন লিড ধরা থেমে গেছে।" : ""} আপগ্রেড: ${BILLING}${footerText}`,
  });
}

/**
 * Trial nudges on day 1, 4 and 8: what is still missing from setup, and on day 8 what the trial
 * has brought in so far. Sent only when there is something useful to say.
 */
export function trialNudgeEmail(
  owner: Owner,
  input: {
    day: 1 | 4 | 8;
    daysLeft: number;
    missing: { title: string; why: string }[];
    recoveredValue: number;
    recovered: number;
    riskCaught: number;
  },
): Mail {
  const left = `${bnDigits(Math.max(1, input.daysLeft))} দিন`;
  const value = input.recoveredValue > 0 || input.riskCaught > 0;
  const subject =
    input.day === 8 && value
      ? `ট্রায়ালে এ পর্যন্ত ${input.recoveredValue > 0 ? `${taka(input.recoveredValue)} ফেরত এসেছে` : `${bnDigits(input.riskCaught)}টি ঝুঁকির অর্ডার ধরা পড়েছে`}`
      : input.missing.length
        ? `সেটআপের আর ${bnDigits(input.missing.length)}টি ধাপ বাকি`
        : `${owner.name}-এর ট্রায়াল কেমন চলছে?`;
  const list = input.missing
    .map(
      (step) =>
        `<tr><td style="padding:10px 0;border-top:1px solid ${BRAND.line};font-family:${FONT}"><div style="font-size:14px;font-weight:700;color:${BRAND.ink}">☐ ${escapeHtml(step.title)}</div><div style="margin-top:2px;font-size:13px;line-height:20px;color:${BRAND.muted}">${escapeHtml(step.why)}</div></td></tr>`,
    )
    .join("");
  const blocks: string[] = [];
  if (input.day === 8 && value) {
    blocks.push(
      highlightBox({
        value: input.recoveredValue > 0 ? taka(input.recoveredValue) : `${bnDigits(input.riskCaught)}টি`,
        caption:
          input.recoveredValue > 0
            ? `${bnDigits(input.recovered)}টি হারানো অর্ডার ফেরত এসেছে${input.riskCaught > 0 ? ` · ${bnDigits(input.riskCaught)}টি ঝুঁকির অর্ডার ধরা পড়েছে` : ""}`
            : "ঝুঁকির অর্ডার আগেই ধরা পড়েছে",
        tone: "green",
      }),
    );
  }
  if (list) blocks.push(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-family:${FONT}">${list}</table>`);
  const intro =
    input.day === 8 && value
      ? `${strong(owner.name)}-এর ট্রায়ালের আর ${left} বাকি। এ পর্যন্ত যা হয়েছে নিচে দেখুন।${input.missing.length ? " বাকি ধাপগুলো শেষ করলে আরও বেশি অর্ডার বাঁচবে।" : ""}`
      : input.missing.length
        ? `${strong(owner.name)}-এর ট্রায়ালের আর ${left} বাকি। নিচের ধাপগুলো শেষ হলে SalesRescue পুরোপুরি কাজ শুরু করবে, প্রতিটায় দুই-এক মিনিট লাগে।`
        : `${strong(owner.name)}-এর সেটআপ শেষ, দারুণ! ট্রায়ালের আর ${left} বাকি।`;
  return brandedEmail({
    subject,
    preheader: input.missing.length ? input.missing.map((step) => step.title).join(" · ") : `ট্রায়ালের আর ${left} বাকি`,
    label: "ফ্রি ট্রায়াল",
    title: input.day === 8 && value ? "ট্রায়ালে এ পর্যন্ত" : input.missing.length ? "সেটআপ শেষ করুন" : "ট্রায়াল চলছে",
    greeting: hello(owner),
    intro,
    blocks,
    button: { label: input.missing.length ? "সেটআপ শেষ করুন" : "ড্যাশবোর্ড খুলুন", url: DASHBOARD },
    note: "কোথাও আটকালে এই ইমেইলের উত্তর দিন বা ড্যাশবোর্ডের সাপোর্ট থেকে WhatsApp করুন, আমরা সেটআপ করে দেব।",
    english: `Your SalesRescue trial has ${input.daysLeft} days left.${input.missing.length ? ` ${input.missing.length} setup steps are still open.` : ""}`,
    text: `${plain(owner)}\n\nট্রায়ালের আর ${left} বাকি।${input.missing.length ? `\nবাকি ধাপ:\n${input.missing.map((step) => `- ${step.title}`).join("\n")}` : ""}\nড্যাশবোর্ড: ${DASHBOARD}${footerText}`,
  });
}
