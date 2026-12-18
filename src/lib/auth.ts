import "server-only";

import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { getSql, isUniqueViolation } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { DEFAULT_SMS_TEMPLATE } from "@/lib/sms-template";
import { generateApiKey } from "@/lib/api-key";
import { findStoreByEmail, findStoreById, mapStore, type StoreRecord } from "@/lib/stores";

export const SESSION_COOKIE = "sr_session";
const SESSION_DAYS = 30;
const KEY_LENGTH = 64;

export class AppConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppConfigError";
  }
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, KEY_LENGTH);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [algo, saltB64, hashB64] = stored.split("$");
  if (algo !== "scrypt" || !saltB64 || !hashB64) return false;
  const salt = Buffer.from(saltB64, "base64");
  const expected = Buffer.from(hashB64, "base64");
  if (salt.length !== 16 || expected.length === 0) return false;
  const actual = scryptSync(password, salt, expected.length);
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new AppConfigError("SESSION_SECRET is not set");
  return secret;
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(`${sessionSecret()}:${token}`).digest("hex");
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  };
}

export async function createSession(storeId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(token);
  const sql = getSql();
  await sql.query(
    `INSERT INTO sessions (store_id, token_hash, expires_at)
     VALUES ($1, $2, now() + interval '30 days')`,
    [storeId, tokenHash],
  );
  return token;
}

export async function destroySession(token: string | undefined) {
  if (!token) return;
  try {
    const sql = getSql();
    await sql.query(`DELETE FROM sessions WHERE token_hash = $1`, [hashSessionToken(token)]);
  } catch (error) {
    if (error instanceof AppConfigError) return;
    throw error;
  }
}

async function storeFromToken(token: string): Promise<StoreRecord | null> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT s.id, s.name, s.slug, s.owner_name, s.email, s.password_hash, s.phone, s.platform, s.api_key,
            s.partial_cod_enabled, s.risk_threshold, s.dhaka_advance, s.outside_dhaka_advance,
            s.bkash_number, s.nagad_number, s.sms_provider, s.sms_api_key, s.sms_sender_id,
            s.sms_delay_minutes, s.sms_template_bn, s.courier_api_provider, s.courier_api_key,
            s.telegram_bot_token, s.telegram_chat_id, s.avg_return_cost,
            s.followup_enabled, s.followup_min_cart, s.followup_delay_hours, s.followup_template_bn,
            s.checkout_url, s.checkout_alert_open, s.checkout_checked_at, s.checkout_last_error, s.created_at
     FROM sessions sess
     JOIN stores s ON s.id = sess.store_id
     WHERE sess.token_hash = $1 AND sess.expires_at > now()
     LIMIT 1`,
    [hashSessionToken(token)],
  );
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row || typeof row !== "object") return null;
  return mapStore(row as Record<string, unknown>);
}

export const getCurrentStore = cache(async (): Promise<StoreRecord | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return storeFromToken(token);
});

export async function requireStore(): Promise<StoreRecord> {
  const store = await getCurrentStore();
  if (!store) throw new HttpError(401, "লগইন করা নেই।");
  return store;
}

function slugBase(name: string): string {
  const ascii = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return ascii || "store";
}

export async function registerStore(input: {
  storeName: string;
  ownerName: string;
  email: string;
  password: string;
  phone: string | null;
  platform: string;
}): Promise<StoreRecord> {
  const sql = getSql();
  const passwordHash = hashPassword(input.password);
  let lastError: unknown;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const apiKey = generateApiKey();
    const slug = `${slugBase(input.storeName)}-${randomBytes(3).toString("hex")}`;
    try {
      const rows = await sql.query(
        `INSERT INTO stores (
           name, slug, owner_name, email, password_hash, phone, platform, api_key, sms_template_bn
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [
          input.storeName,
          slug,
          input.ownerName,
          input.email,
          passwordHash,
          input.phone,
          input.platform,
          apiKey,
          DEFAULT_SMS_TEMPLATE,
        ],
      );
      const id = Array.isArray(rows) ? String((rows[0] as { id?: string } | undefined)?.id ?? "") : "";
      const created = id ? await findStoreById(id) : null;
      if (!created) throw new HttpError(500, "অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু স্টোর পড়া যায়নি।");
      return created;
    } catch (error) {
      lastError = error;
      if (isUniqueViolation(error)) {
        const message = error instanceof Error ? error.message : "";
        if (/email/i.test(message)) {
          throw new HttpError(409, "এই ইমেইলে আগেই অ্যাকাউন্ট আছে। লগইন করুন।");
        }
        continue;
      }
      throw error;
    }
  }
  throw lastError instanceof Error ? lastError : new HttpError(500, "স্টোর ঠিকানা তৈরি করা যায়নি।");
}

export async function loginStore(email: string, password: string): Promise<StoreRecord> {
  const store = await findStoreByEmail(email);
  if (!store || !verifyPassword(password, store.passwordHash)) {
    throw new HttpError(401, "ইমেইল বা পাসওয়ার্ড সঠিক নয়।");
  }
  return store;
}
