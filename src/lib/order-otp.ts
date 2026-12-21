import "server-only";

import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";
import type { RiskEvaluation } from "@/lib/risk-engine";
import { sendStoreSms } from "@/lib/sms";
import type { StoreRecord } from "@/lib/stores";

const CODE_MINUTES = 10;
const RESEND_SECONDS = 60;
const CODES_PER_DAY = 5;
const MAX_ATTEMPTS = 5;
/** Once a number is confirmed, the buyer isn't asked again for this long. */
const VERIFIED_MINUTES = 30;

function secret(): string {
  return process.env.SESSION_SECRET || "salesrescue-order-otp";
}

function codeHash(storeId: string, phone: string, code: string): string {
  return createHmac("sha256", secret()).update(`${storeId}:${phone}:${code}`).digest("hex");
}

/** The shop wants risky buyers to confirm their number, and it can send SMS. */
export function otpApplies(store: StoreRecord, risk: Pick<RiskEvaluation, "riskLevel">): boolean {
  if (!store.otpRisky || store.smsProvider === "none" || !store.smsApiKey) return false;
  return risk.riskLevel === "medium" || risk.riskLevel === "high";
}

export async function recentlyVerified(storeId: string, phone: string): Promise<boolean> {
  const rows = (await getSql().query(
    `SELECT 1 FROM order_otps WHERE store_id = $1 AND phone_normalized = $2
       AND verified_at >= now() - ($3::int * interval '1 minute') LIMIT 1`,
    [storeId, phone, VERIFIED_MINUTES],
  )) as unknown[];
  return rows.length > 0;
}

/** Sends a code unless one went out in the last minute. Returns whether a new SMS was sent. */
export async function sendOrderOtp(store: StoreRecord, phone: string): Promise<{ sent: boolean }> {
  const sql = getSql();
  const recent = (await sql.query(
    `SELECT COUNT(*)::int AS day,
            COUNT(*) FILTER (WHERE created_at >= now() - ($3::int * interval '1 second'))::int AS fresh
       FROM order_otps WHERE store_id = $1 AND phone_normalized = $2 AND created_at >= now() - interval '1 day'`,
    [store.id, phone, RESEND_SECONDS],
  )) as { day: number; fresh: number }[];
  if ((recent[0]?.fresh ?? 0) > 0) return { sent: false };
  if ((recent[0]?.day ?? 0) >= CODES_PER_DAY) {
    throw new HttpError(429, "অনেকবার কোড চাওয়া হয়েছে। দোকানে সরাসরি ফোন করে অর্ডার দিন।");
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await sql.query(
    `INSERT INTO order_otps (store_id, phone_normalized, code_hash, expires_at) VALUES ($1, $2, $3, now() + ($4::int * interval '1 minute'))`,
    [store.id, phone, codeHash(store.id, phone, code), CODE_MINUTES],
  );
  try {
    await sendStoreSms(store, phone, `${store.name}: আপনার অর্ডারের কোড ${code}। ১০ মিনিট কাজ করবে।`);
  } catch (error) {
    console.error("[order-otp] send failed", error instanceof Error ? error.message : error);
    throw new HttpError(502, "কোড পাঠানো যায়নি। একটু পরে আবার চেষ্টা করুন।");
  }
  return { sent: true };
}

/** Checks the code the buyer typed; marks the number confirmed on success. */
export async function verifyOrderOtp(storeId: string, phone: string, raw: string): Promise<void> {
  const clean = raw.replace(/\D/g, "");
  const rows = (await getSql().query(
    `UPDATE order_otps SET attempts = attempts + 1
      WHERE id = (SELECT id FROM order_otps WHERE store_id = $1 AND phone_normalized = $2 AND verified_at IS NULL
                   ORDER BY created_at DESC LIMIT 1)
      RETURNING id, code_hash, attempts, expires_at`,
    [storeId, phone],
  )) as { id: string; code_hash: string; attempts: number; expires_at: string }[];
  const row = rows[0];
  if (!row || new Date(row.expires_at).getTime() < Date.now() || row.attempts > MAX_ATTEMPTS) {
    throw new HttpError(400, "কোডের মেয়াদ শেষ। নতুন কোড চেয়ে নিন।");
  }
  const expected = Buffer.from(row.code_hash);
  const given = Buffer.from(codeHash(storeId, phone, clean));
  if (clean.length !== 6 || expected.length !== given.length || !timingSafeEqual(expected, given)) {
    throw new HttpError(400, "কোড মেলেনি। SMS-এ আসা ৬ সংখ্যার কোডটি আবার দেখে দিন।");
  }
  await getSql().query(`UPDATE order_otps SET verified_at = now() WHERE id = $1`, [row.id]);
}

export async function markLeadOtpVerified(storeId: string, leadId: string): Promise<void> {
  await getSql().query(`UPDATE leads SET otp_verified = true WHERE store_id = $1 AND id = $2`, [storeId, leadId]);
}
