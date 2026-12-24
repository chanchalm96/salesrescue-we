import "server-only";

import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { getSql, isUniqueViolation } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { DEFAULT_SMS_TEMPLATE } from "@/lib/sms-template";
import { generateApiKey } from "@/lib/api-key";
import { findStoreByEmail, findStoreById, findStoresByPhone, mapStore, type StoreRecord } from "@/lib/stores";
import { normalizeBdPhone } from "@/lib/phone";
import { findMemberLogin } from "@/lib/team";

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

/**
 * A shop login. With impersonatorAdminId it is the super admin viewing the shop: the session
 * is short and the dashboard shows a banner saying so.
 */
export async function createSession(
  storeId: string,
  options: { impersonatorAdminId?: string; minutes?: number; memberId?: string | null } = {},
): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(token);
  const sql = getSql();
  const minutes = options.minutes ?? SESSION_DAYS * 24 * 60;
  await sql.query(
    `INSERT INTO sessions (store_id, token_hash, expires_at, impersonator_admin_id, member_id)
     VALUES ($1, $2, now() + ($3::int * interval '1 minute'), $4, $5)`,
    [storeId, tokenHash, minutes, options.impersonatorAdminId ?? null, options.memberId ?? null],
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
    `SELECT s.*, sess.impersonator_admin_id, sess.member_id, m.name AS member_name,
       (SELECT p.is_trial FROM plans p WHERE p.id = s.plan_id) AS plan_is_trial,
       (SELECT p.name FROM plans p WHERE p.id = s.plan_id) AS plan_name
     FROM sessions sess
     JOIN stores s ON s.id = sess.store_id
     LEFT JOIN store_members m ON m.id = sess.member_id
     WHERE sess.token_hash = $1 AND sess.expires_at > now()
       AND (sess.member_id IS NULL OR (m.active AND m.removed_at IS NULL
         AND (s.plan_id IS NULL OR EXISTS (SELECT 1 FROM plans pf WHERE pf.id = s.plan_id AND 'team' = ANY(pf.features)))))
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

export const OWNER_ONLY_MESSAGE = "এই অংশটা শুধু দোকানের মালিক দেখতে পারেন।";

/** Pages a team member (moderator) may not open: settings, billing, money, connections, team. */
export async function requireOwner(): Promise<StoreRecord> {
  const store = await requireStore();
  if (store.memberId) throw new HttpError(403, OWNER_ONLY_MESSAGE);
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

/** Logs in with the shop's email, or with its mobile number. */
export type LoginResult = { store: StoreRecord; memberId: string | null; memberName: string | null };

/**
 * The owner logs in with email or phone; a team member with the phone the owner saved for them.
 * The owner is tried first.
 */
export async function loginStoreOrMember(identifier: string, password: string): Promise<LoginResult> {
  try {
    return { store: await loginStore(identifier, password), memberId: null, memberName: null };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401) throw error;
    const phone = normalizeBdPhone(identifier);
    if (phone.ok) {
      const member = await findMemberLogin(phone.phone, password);
      if (member) {
        const store = await findStoreById(member.storeId);
        if (store) return { store, memberId: member.id, memberName: member.name };
      }
    }
    throw error;
  }
}

export async function loginStore(identifier: string, password: string): Promise<StoreRecord> {
  if (identifier.includes("@")) {
    const store = await findStoreByEmail(identifier.toLowerCase());
    if (store && verifyPassword(password, store.passwordHash)) return store;
    throw new HttpError(401, "ইমেইল/মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়।");
  }
  const phone = normalizeBdPhone(identifier);
  if (phone.ok) {
    // One number can own more than one shop: the password decides which.
    for (const store of await findStoresByPhone(phone.phone)) {
      if (verifyPassword(password, store.passwordHash)) return store;
    }
  }
  throw new HttpError(401, "ইমেইল/মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়।");
}
