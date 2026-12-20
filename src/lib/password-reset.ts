import "server-only";

import { randomInt, timingSafeEqual } from "node:crypto";
import { hashPassword, hashSessionToken } from "@/lib/auth";
import { hashIp, requestClientIp } from "@/lib/courier-access";
import { getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { mailConfigured, sendMail } from "@/lib/mailer";
import { dhakaTodayKey } from "@/lib/overview-series";
import { normalizeBdPhone } from "@/lib/phone";
import { sendBulkSmsBd, sendGreenweb } from "@/lib/sms";
import { findStoreByEmail, findStoresByPhone, type StoreRecord } from "@/lib/stores";

const CODE_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const CODES_PER_IDENTIFIER_PER_HOUR = 3;
const REQUESTS_PER_IP_PER_DAY = 20;

export type ResetChannel = "email" | "sms";

/** SalesRescue's own SMS account for reset codes (never a shop's key). */
function platformSms(): { provider: "greenweb" | "bulksmsbd"; apiKey: string; senderId: string } | null {
  const provider = process.env.PLATFORM_SMS_PROVIDER;
  const apiKey = process.env.PLATFORM_SMS_API_KEY || "";
  if (!apiKey || (provider !== "greenweb" && provider !== "bulksmsbd")) return null;
  return { provider, apiKey, senderId: process.env.PLATFORM_SMS_SENDER_ID || "" };
}

/** "email:…" or "phone:01…", plus how a code would reach it. */
function parseIdentifier(raw: string): { key: string; channel: ResetChannel; email?: string; phone?: string } {
  const value = raw.trim();
  if (value.includes("@")) {
    const email = value.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "সঠিক ইমেইল বা মোবাইল নম্বর দিন।");
    return { key: `email:${email}`, channel: "email", email };
  }
  const phone = normalizeBdPhone(value);
  if (!phone.ok) throw new HttpError(400, "সঠিক ইমেইল বা মোবাইল নম্বর দিন।");
  return { key: `phone:${phone.phone}`, channel: "sms", phone: phone.phone };
}

async function storesFor(id: ReturnType<typeof parseIdentifier>): Promise<StoreRecord[]> {
  if (id.email) {
    const store = await findStoreByEmail(id.email);
    return store ? [store] : [];
  }
  return id.phone ? findStoresByPhone(id.phone) : [];
}

function codeHash(key: string, code: string): string {
  return hashSessionToken(`pw-reset:${key}:${code}`);
}

async function limitIp(request: Request) {
  const rows = await getSql().query(
    `INSERT INTO public_rate_limits (ip_hash, day_key, count) VALUES ($1, $2, 1)
     ON CONFLICT (ip_hash, day_key) DO UPDATE SET count = public_rate_limits.count + 1
     WHERE public_rate_limits.count < $3 RETURNING count`,
    [hashIp(requestClientIp(request)), `pw-reset:${dhakaTodayKey()}`, REQUESTS_PER_IP_PER_DAY],
  );
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new HttpError(429, "আজ অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।");
  }
}

/**
 * Sends a 6-digit code. The answer is the same whether or not an account exists,
 * so nobody can use this page to find out who has an account.
 */
export async function requestPasswordReset(request: Request, raw: string): Promise<{ channel: ResetChannel }> {
  const id = parseIdentifier(raw);
  if (id.channel === "email" && !mailConfigured()) {
    throw new HttpError(503, "এই মুহূর্তে ইমেইলে কোড পাঠানো যাচ্ছে না। মোবাইল নম্বর দিয়ে চেষ্টা করুন বা সাপোর্টে যোগাযোগ করুন।");
  }
  const sms = platformSms();
  if (id.channel === "sms" && !sms) {
    throw new HttpError(503, "এই মুহূর্তে SMS-এ কোড পাঠানো যাচ্ছে না। ইমেইল দিয়ে চেষ্টা করুন বা সাপোর্টে যোগাযোগ করুন।");
  }
  await limitIp(request);
  const sql = getSql();
  const recent = await sql.query(
    `SELECT count(*)::int AS n FROM password_resets WHERE identifier = $1 AND created_at > now() - interval '1 hour'`,
    [id.key],
  );
  if (Number((recent[0] as { n?: number } | undefined)?.n ?? 0) >= CODES_PER_IDENTIFIER_PER_HOUR) {
    throw new HttpError(429, "অনেকবার কোড চাওয়া হয়েছে। এক ঘণ্টা পরে আবার চেষ্টা করুন।");
  }

  const stores = await storesFor(id);
  if (stores.length === 0) return { channel: id.channel };

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await sql.query(`UPDATE password_resets SET used_at = now() WHERE identifier = $1 AND used_at IS NULL`, [id.key]);
  await sql.query(
    `INSERT INTO password_resets (identifier, code_hash, expires_at) VALUES ($1, $2, now() + ($3::int * interval '1 minute'))`,
    [id.key, codeHash(id.key, code), CODE_MINUTES],
  );
  const storeName = stores[0].name;
  try {
    if (id.channel === "email" && id.email) {
      await sendMail({
        to: id.email,
        subject: `SalesRescue কোড: ${code}`,
        text: `${storeName} — পাসওয়ার্ড রিসেট কোড: ${code}\n\nকোডটা ${CODE_MINUTES} মিনিট কাজ করবে। আপনি না চাইলে এই ইমেইল উপেক্ষা করুন, কিছুই বদলাবে না।\n\nYour SalesRescue password reset code is ${code}. It expires in ${CODE_MINUTES} minutes.`,
        html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#0f172a">
<h2 style="margin:0 0 8px">SalesRescue</h2>
<p style="margin:0 0 16px;color:#475569">${escapeHtml(storeName)} — পাসওয়ার্ড রিসেট</p>
<p style="font-size:32px;letter-spacing:8px;font-weight:bold;margin:0 0 16px">${code}</p>
<p style="color:#475569;margin:0 0 8px">কোডটা ${CODE_MINUTES} মিনিট কাজ করবে। আপনি না চাইলে এই ইমেইল উপেক্ষা করুন, কিছুই বদলাবে না।</p>
<p style="color:#94a3b8;font-size:12px;margin:0">Your password reset code. It expires in ${CODE_MINUTES} minutes.</p></div>`,
      });
    } else if (id.phone && sms) {
      const message = `SalesRescue কোড: ${code}। ${CODE_MINUTES} মিনিট কাজ করবে। কাউকে বলবেন না।`;
      if (sms.provider === "greenweb") await sendGreenweb(sms.apiKey, id.phone, message);
      else await sendBulkSmsBd(sms.apiKey, sms.senderId, id.phone, message);
    }
  } catch (error) {
    console.error("[password-reset] send failed", error instanceof Error ? error.message : error);
    throw new HttpError(502, "কোড পাঠানো যায়নি। একটু পরে আবার চেষ্টা করুন।");
  }
  return { channel: id.channel };
}

/** Checks the code and sets the new password on every shop that belongs to this email/number. */
export async function completePasswordReset(raw: string, code: string, password: string): Promise<StoreRecord> {
  const id = parseIdentifier(raw);
  if (password.length < 8) throw new HttpError(400, "পাসওয়ার্ড অন্তত ৮ অক্ষরের হতে হবে।");
  const clean = code.replace(/\D/g, "");
  const sql = getSql();
  const rows = await sql.query(
    `UPDATE password_resets SET attempts = attempts + 1
     WHERE id = (SELECT id FROM password_resets WHERE identifier = $1 AND used_at IS NULL
                 ORDER BY created_at DESC LIMIT 1)
     RETURNING id, code_hash, attempts, expires_at`,
    [id.key],
  );
  const row = rows[0] as { id: string; code_hash: string; attempts: number; expires_at: string } | undefined;
  const wrong = new HttpError(400, "কোড সঠিক নয় বা মেয়াদ শেষ। নতুন কোড চেয়ে নিন।");
  if (!row || new Date(row.expires_at).getTime() < Date.now() || row.attempts > MAX_ATTEMPTS) throw wrong;
  const expected = Buffer.from(row.code_hash);
  const given = Buffer.from(codeHash(id.key, clean));
  if (clean.length !== 6 || expected.length !== given.length || !timingSafeEqual(expected, given)) {
    if (row.attempts >= MAX_ATTEMPTS) {
      await sql.query(`UPDATE password_resets SET used_at = now() WHERE id = $1`, [row.id]);
      throw new HttpError(400, "অনেকবার ভুল কোড দেওয়া হয়েছে। নতুন কোড চেয়ে নিন।");
    }
    throw new HttpError(400, "কোড সঠিক নয়। আবার দেখে লিখুন।");
  }
  const stores = await storesFor(id);
  if (stores.length === 0) throw wrong;
  await sql.query(`UPDATE password_resets SET used_at = now() WHERE id = $1`, [row.id]);
  const hash = hashPassword(password);
  const ids = stores.map((store) => store.id);
  await sql.query(`UPDATE stores SET password_hash = $2 WHERE id = ANY($1::uuid[])`, [ids, hash]);
  // Anyone still logged in with the old password is signed out.
  await sql.query(`DELETE FROM sessions WHERE store_id = ANY($1::uuid[]) AND impersonator_admin_id IS NULL`, [ids]);
  return stores[0];
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
}
