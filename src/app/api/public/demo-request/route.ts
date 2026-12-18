import { connection } from "next/server";
import { hashIp, requestClientIp } from "@/lib/courier-access";
import { DatabaseConfigError, getSql } from "@/lib/db";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { dhakaTodayKey } from "@/lib/overview-series";
import { normalizeBdPhone } from "@/lib/phone";
import { sendTelegramMessage } from "@/lib/telegram";

const DAILY_LIMIT_PER_IP = 5;

/**
 * Saves a "free setup" request from the homepage. If ADMIN_TELEGRAM_BOT_TOKEN
 * and ADMIN_TELEGRAM_CHAT_ID are set, the owner also gets a Telegram alert.
 */
export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request);
    const name = textField(body.name, 120);
    const storeLink = textField(body.storeLink, 300);
    const daily = Number(body.dailyOrders);
    const phone = normalizeBdPhone(typeof body.whatsapp === "string" ? body.whatsapp : "");
    const locale = body.locale === "en" ? "en" : "bn";

    if (name.length < 2) throw new HttpError(400, "নাম লিখুন।");
    if (storeLink.length < 3) throw new HttpError(400, "স্টোর বা পেজের লিংক দিন।");
    if (!Number.isInteger(daily) || daily < 1 || daily > 100000) throw new HttpError(400, "দৈনিক অর্ডার সংখ্যা দিন।");
    if (!phone.ok) throw new HttpError(400, "সঠিক বাংলাদেশি মোবাইল নম্বর দিন।");

    const sql = getSql();
    const ipHash = hashIp(requestClientIp(request));
    const limited = await sql.query(
      `INSERT INTO public_rate_limits (ip_hash, day_key, count)
       VALUES ($1, $2, 1)
       ON CONFLICT (ip_hash, day_key)
       DO UPDATE SET count = public_rate_limits.count + 1
       WHERE public_rate_limits.count < $3
       RETURNING count`,
      [ipHash, `demo:${dhakaTodayKey()}`, DAILY_LIMIT_PER_IP],
    );
    if (!Array.isArray(limited) || limited.length === 0) {
      throw new HttpError(429, "আজ অনেকবার অনুরোধ পাঠানো হয়েছে। সরাসরি WhatsApp-এ লিখুন।");
    }

    await sql.query(
      `INSERT INTO demo_requests (name, store_link, daily_orders, whatsapp, locale, ip_hash)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [name, storeLink, daily, phone.phone, locale, ipHash],
    );

    const token = process.env.ADMIN_TELEGRAM_BOT_TOKEN ?? "";
    const chatId = process.env.ADMIN_TELEGRAM_CHAT_ID ?? "";
    if (token && chatId) {
      await sendTelegramMessage(
        token,
        chatId,
        `নতুন ফ্রি সেটআপ অনুরোধ\nনাম: ${name}\nস্টোর: ${storeLink}\nদৈনিক অর্ডার: ${daily}\nWhatsApp: ${phone.phone}`,
      ).catch(() => undefined);
    }

    return json({ ok: true });
  } catch (error) {
    if (error instanceof DatabaseConfigError) return json({ error: "অনুরোধ এখন সেভ করা যাচ্ছে না।" }, 503);
    return toErrorResponse(error, false, "customer");
  }
}
