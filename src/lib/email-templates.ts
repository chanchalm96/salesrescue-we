import "server-only";

import { SUPPORT_EMAIL } from "@/lib/mailer";
import { SITE_URL } from "@/lib/seo";

/**
 * SalesRescue's email look. Every email goes through brandedEmail() so they all share
 * the same logo, card, colours, button, notes and footer. Table layout + inline styles,
 * because that is what Gmail, Outlook and phone mail apps render reliably.
 */

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
export const bnDigits = (value: number | string) => String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
}

export const FONT = "'Noto Sans Bengali','Hind Siliguri',-apple-system,'Segoe UI',Roboto,Arial,sans-serif";
const LATIN = "-apple-system,'Segoe UI',Roboto,Arial,sans-serif";

export const BRAND = {
  ink: "#0B1512",
  teal: "#0F766E",
  green: "#10B981",
  text: "#475569",
  muted: "#94A3B8",
  line: "#E7E5DF",
  page: "#F3F4F1",
};

/** A big highlighted box: a code, an amount, a status. */
export function highlightBox(input: { value: string; caption?: string; mono?: boolean; tone?: "green" | "amber" | "red" }): string {
  const tones = {
    green: { bg: "#ECFDF5", border: "#A7F3D0", value: "#064E3B", caption: "#047857" },
    amber: { bg: "#FFFBEB", border: "#FDE68A", value: "#78350F", caption: "#B45309" },
    red: { bg: "#FEF2F2", border: "#FECACA", value: "#7F1D1D", caption: "#B91C1C" },
  };
  const t = tones[input.tone ?? "green"];
  const font = input.mono ? "'SFMono-Regular',Menlo,Consolas,monospace" : FONT;
  const spacing = input.mono ? "letter-spacing:10px;" : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${t.bg};border:1px solid ${t.border};border-radius:14px">
  <tr><td align="center" style="padding:22px 12px ${input.caption ? "8px" : "22px"};font-family:${font};font-size:34px;line-height:42px;${spacing}font-weight:700;color:${t.value}">${input.value}</td></tr>
  ${input.caption ? `<tr><td align="center" style="padding:0 12px 18px;font-family:${FONT};font-size:13px;line-height:20px;color:${t.caption}">${input.caption}</td></tr>` : ""}
</table>`;
}

/** A row of progress steps, like an order tracker. */
export function progressSteps(title: string, steps: { label: string; state: "done" | "current" | "next" }[]): string {
  const cells = steps
    .map(({ label, state }) => {
      const dot =
        state === "done"
          ? `background:${BRAND.green};border:2px solid ${BRAND.green}`
          : state === "current"
            ? `background:#ffffff;border:2px solid ${BRAND.green}`
            : "background:#ffffff;border:2px solid #CBD5E1";
      const color = state === "next" ? BRAND.muted : state === "current" ? BRAND.teal : "#334155";
      return `<td align="center" width="${Math.floor(100 / steps.length)}%" style="padding:0 4px">
        <div style="width:14px;height:14px;border-radius:50%;${dot};margin:0 auto 8px"></div>
        <div style="font-family:${FONT};font-size:12px;line-height:16px;color:${color};font-weight:${state === "current" ? 700 : 500}">${label}</div>
      </td>`;
    })
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${BRAND.line};border-radius:14px">
  <tr><td style="padding:16px 16px 4px;font-family:${FONT};font-size:14px;font-weight:700;color:${BRAND.ink}">${title}</td></tr>
  <tr><td style="padding:10px 8px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${cells}</tr></table></td></tr>
</table>`;
}

/** Label/value rows, like an order summary. */
export function detailRows(rows: { label: string; value: string }[]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${BRAND.line};border-radius:14px">
  ${rows
    .map(
      (row, index) => `<tr><td style="padding:12px 16px;${index ? `border-top:1px solid ${BRAND.line};` : ""}font-family:${FONT};font-size:14px;color:${BRAND.text}">${row.label}</td>
      <td align="right" style="padding:12px 16px;${index ? `border-top:1px solid ${BRAND.line};` : ""}font-family:${FONT};font-size:14px;font-weight:700;color:${BRAND.ink}">${row.value}</td></tr>`,
    )
    .join("")}
</table>`;
}

type Block = string;

/**
 * The shared frame. `blocks` are pieces of HTML (highlightBox, progressSteps, detailRows or a
 * paragraph) stacked inside the card. Text values must already be escaped.
 */
export function brandedEmail(input: {
  subject: string;
  preheader: string;
  label: string;
  title: string;
  greeting?: string;
  intro?: string;
  blocks?: Block[];
  button?: { label: string; url: string };
  note?: string;
  english?: string;
  text: string;
}) {
  const section = (html: string, top = 20) => `<tr><td style="padding:${top}px 28px 0">${html}</td></tr>`;
  const html = `<!DOCTYPE html>
<html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(input.subject)}</title></head>
<body style="margin:0;padding:0;background:${BRAND.page}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${input.preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.page}">
<tr><td align="center" style="padding:28px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid ${BRAND.line};border-radius:18px;overflow:hidden">
    <tr><td style="height:4px;background:${BRAND.green};font-size:0;line-height:0">&nbsp;</td></tr>
    <tr><td style="padding:24px 28px 0">
      <a href="${SITE_URL}" style="text-decoration:none"><img src="${SITE_URL}/brand-email-logo.png" width="132" height="36" alt="SalesRescue" style="display:block;border:0;height:36px;width:132px"></a>
    </td></tr>
    <tr><td style="padding:22px 28px 0;font-family:${FONT}">
      <div style="font-size:12px;letter-spacing:1.5px;font-weight:700;color:${BRAND.teal};text-transform:uppercase">${input.label}</div>
      <h1 style="margin:6px 0 0;font-size:26px;line-height:34px;color:${BRAND.ink};font-weight:700">${input.title}</h1>
      ${input.greeting ? `<p style="margin:14px 0 0;font-size:15px;line-height:24px;color:#334155">${input.greeting}</p>` : ""}
      ${input.intro ? `<p style="margin:4px 0 0;font-size:15px;line-height:24px;color:${BRAND.text}">${input.intro}</p>` : ""}
    </td></tr>
    ${(input.blocks ?? []).map((block, index) => section(block, index ? 16 : 20)).join("")}
    ${
      input.button
        ? `<tr><td align="center" style="padding:24px 28px 0"><a href="${input.button.url}" style="display:inline-block;background:${BRAND.teal};color:#ffffff;text-decoration:none;font-family:${FONT};font-size:15px;font-weight:700;line-height:20px;padding:13px 28px;border-radius:999px">${input.button.label}</a></td></tr>`
        : ""
    }
    ${
      input.note
        ? section(
            `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;border-radius:12px"><tr><td style="padding:14px 16px;font-family:${FONT};font-size:13px;line-height:21px;color:${BRAND.text}">${input.note}</td></tr></table>`,
            22,
          )
        : ""
    }
    <tr><td style="padding:${input.english ? "18px" : "8px"} 28px 26px;font-family:${LATIN};font-size:12px;line-height:18px;color:${BRAND.muted}">${input.english ?? ""}</td></tr>
  </table>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
    <tr><td align="center" style="padding:18px 12px 0;font-family:${FONT};font-size:12px;line-height:19px;color:${BRAND.muted}">
      <a href="${SITE_URL}" style="color:${BRAND.teal};text-decoration:none;font-weight:600">SalesRescue</a> · অসম্পূর্ণ অর্ডার উদ্ধার আর COD ঝুঁকি যাচাই<br>
      প্রশ্ন বা সমস্যা? <a href="mailto:${SUPPORT_EMAIL}" style="color:${BRAND.teal};text-decoration:none">${SUPPORT_EMAIL}</a>-এ লিখুন বা এই ইমেইলের উত্তর দিন।
    </td></tr>
  </table>
</td></tr>
</table>
</body></html>`;
  return { subject: input.subject, text: input.text, html };
}

/** Password reset code. */
export function resetCodeEmail(input: { code: string; minutes: number; storeName: string; ownerName?: string | null }) {
  const store = escapeHtml(input.storeName);
  const name = input.ownerName ? escapeHtml(input.ownerName) : "";
  const minutes = bnDigits(input.minutes);
  return brandedEmail({
    subject: `SalesRescue কোড: ${input.code}`,
    preheader: `আপনার কোড ${input.code} — ${minutes} মিনিট কাজ করবে।`,
    label: "পাসওয়ার্ড রিসেট",
    title: "আপনার লগইন কোড",
    greeting: name ? `হ্যালো ${name},` : "হ্যালো,",
    intro: `<strong style="color:${BRAND.ink}">${store}</strong>-এর পাসওয়ার্ড বদলানোর জন্য নিচের কোডটা SalesRescue-এর পেজে দিন।`,
    blocks: [
      highlightBox({ value: input.code, caption: `⏱ কোডটা ${minutes} মিনিট কাজ করবে`, mono: true }),
      progressSteps("এরপর যা করবেন", [
        { label: "কোড চাওয়া হয়েছে", state: "done" },
        { label: "কোড দিন", state: "current" },
        { label: "নতুন পাসওয়ার্ড", state: "next" },
      ]),
    ],
    button: { label: "কোড দেওয়ার পেজ খুলুন", url: `${SITE_URL}/forgot-password` },
    note: `🔒 <strong style="color:#334155">আপনি চাননি?</strong> তাহলে এই ইমেইল উপেক্ষা করুন, আপনার পাসওয়ার্ড বদলাবে না। কোডটা কাউকে বলবেন না, SalesRescue কখনো ফোনে বা মেসেজে কোড চায় না।`,
    english: `Your SalesRescue password reset code is <strong>${input.code}</strong>. It expires in ${input.minutes} minutes. If you didn't ask for it, you can ignore this email.`,
    text: [
      name ? `হ্যালো ${input.ownerName},` : "হ্যালো,",
      "",
      `${input.storeName}-এর পাসওয়ার্ড বদলানোর কোড: ${input.code}`,
      `কোডটা ${minutes} মিনিট কাজ করবে। কাউকে বলবেন না।`,
      "আপনি না চাইলে এই ইমেইল উপেক্ষা করুন, কিছুই বদলাবে না।",
      "",
      `Your SalesRescue password reset code is ${input.code}. It expires in ${input.minutes} minutes.`,
      "",
      `SalesRescue · ${SITE_URL}`,
    ].join("\n"),
  });
}
