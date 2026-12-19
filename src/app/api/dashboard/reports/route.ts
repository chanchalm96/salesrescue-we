import { connection } from "next/server";
import { audit } from "@/lib/audit";
import { requireStore } from "@/lib/auth";
import { HttpError, json, optionalText, readJson, textField, toErrorResponse } from "@/lib/http";
import { normalizeBdPhone } from "@/lib/phone";
import {
  createReport,
  listStoreReports,
  markRepliesSeen,
  REPORT_KINDS,
  REPORTS_PER_DAY,
  reportsSentToday,
  unseenReplyCount,
  type ReportKind,
} from "@/lib/support-reports";
import { sendTelegramMessage } from "@/lib/telegram";

/** The shop's own reports. `?count=1` returns only how many replies are unread. */
export async function GET(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const params = new URL(request.url).searchParams;
    if (params.get("count") === "1") return json({ ok: true, unseen: await unseenReplyCount(store.id) });
    const reports = await listStoreReports(store.id);
    if (params.get("seen") === "1") await markRepliesSeen(store.id);
    return json({ ok: true, reports });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireStore();
    const body = await readJson(request);
    const kind: ReportKind = REPORT_KINDS.includes(body.kind as ReportKind) ? (body.kind as ReportKind) : "bug";
    const subject = textField(body.subject, 120);
    const message = textField(body.message, 2000);
    const page = optionalText(body.page, 40);
    const phoneRaw = textField(body.contactPhone, 30);
    if (subject.length < 3) throw new HttpError(400, "সমস্যাটা এক লাইনে লিখুন।");
    if (message.length < 10) throw new HttpError(400, "কী হয়েছে একটু বিস্তারিত লিখুন।");
    let contactPhone: string | null = null;
    if (phoneRaw) {
      const phone = normalizeBdPhone(phoneRaw);
      if (!phone.ok) throw new HttpError(400, "সঠিক বাংলাদেশি মোবাইল নম্বর দিন।");
      contactPhone = phone.phone;
    }
    if ((await reportsSentToday(store.id)) >= REPORTS_PER_DAY) {
      throw new HttpError(429, "আজ অনেক রিপোর্ট পাঠানো হয়েছে। জরুরি হলে WhatsApp-এ লিখুন।");
    }
    const userAgent = optionalText(request.headers.get("user-agent"), 300);
    const report = await createReport({ storeId: store.id, kind, subject, message, page, contactPhone, userAgent });
    await audit({ actor: { type: "store", id: store.id, label: store.email }, storeId: store.id, action: "support.report_create", targetType: "support_report", targetId: report.id, details: { kind, subject }, request });

    const token = process.env.ADMIN_TELEGRAM_BOT_TOKEN ?? "";
    const chatId = process.env.ADMIN_TELEGRAM_CHAT_ID ?? "";
    if (token && chatId) {
      const label = kind === "bug" ? "সমস্যা" : kind === "idea" ? "পরামর্শ" : kind === "deletion" ? "⚠️ অ্যাকাউন্ট মুছে ফেলার" : "প্রশ্ন";
      await sendTelegramMessage(
        token,
        chatId,
        `নতুন ${label} রিপোর্ট\nদোকান: ${store.name}\nবিষয়: ${subject}\n${message.slice(0, 500)}${contactPhone ? `\nফোন: ${contactPhone}` : ""}${page ? `\nপেজ: ${page}` : ""}`,
      ).catch(() => undefined);
    }
    return json({ ok: true, report });
  } catch (error) {
    return toErrorResponse(error);
  }
}
