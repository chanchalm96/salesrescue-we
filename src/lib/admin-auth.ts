import "server-only";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { hashPassword, hashSessionToken, verifyPassword } from "@/lib/auth";
import { hashIp, requestClientIp } from "@/lib/courier-access";
import { asText, getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { dhakaTodayKey } from "@/lib/overview-series";

/** Separate cookie and session table from shop logins: a shop session never opens the admin panel. */
export const ADMIN_COOKIE = "sr_admin";
const ADMIN_SESSION_HOURS = 12;
const LOGIN_ATTEMPTS_PER_DAY = 20;

export type AdminUser = { id: string; email: string };

export function adminCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    maxAge: ADMIN_SESSION_HOURS * 60 * 60,
  };
}

function adminTokenHash(token: string): string {
  return hashSessionToken(`admin:${token}`);
}

async function limitLoginAttempts(request: Request) {
  const sql = getSql();
  const rows = await sql.query(
    `INSERT INTO public_rate_limits (ip_hash, day_key, count)
     VALUES ($1, $2, 1)
     ON CONFLICT (ip_hash, day_key)
     DO UPDATE SET count = public_rate_limits.count + 1
     WHERE public_rate_limits.count < $3
     RETURNING count`,
    [hashIp(requestClientIp(request)), `admin-login:${dhakaTodayKey()}`, LOGIN_ATTEMPTS_PER_DAY],
  );
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new HttpError(429, "আজ অনেকবার ভুল চেষ্টা হয়েছে। কাল আবার চেষ্টা করুন।");
  }
}

export async function loginAdmin(request: Request, email: string, password: string): Promise<string> {
  await limitLoginAttempts(request);
  const sql = getSql();
  const rows = await sql.query(`SELECT id, password_hash FROM admin_users WHERE email = $1 LIMIT 1`, [email]);
  const row = (Array.isArray(rows) ? rows[0] : null) as Record<string, unknown> | null;
  // Always run one scrypt so a wrong email takes as long as a wrong password.
  const stored = row ? String(row.password_hash ?? "") : hashPassword(randomBytes(12).toString("hex"));
  if (!verifyPassword(password, stored) || !row) throw new HttpError(401, "ইমেইল বা পাসওয়ার্ড ভুল।");
  const token = randomBytes(32).toString("base64url");
  await sql.query(
    `INSERT INTO admin_sessions (admin_id, token_hash, expires_at)
     VALUES ($1, $2, now() + ($3::int * interval '1 hour'))`,
    [String(row.id), adminTokenHash(token), ADMIN_SESSION_HOURS],
  );
  await sql.query(`UPDATE admin_users SET last_login_at = now() WHERE id = $1`, [String(row.id)]);
  await sql.query(`DELETE FROM admin_sessions WHERE expires_at < now()`);
  return token;
}

export async function logoutAdmin(token: string | undefined) {
  if (!token) return;
  const sql = getSql();
  await sql.query(`DELETE FROM admin_sessions WHERE token_hash = $1`, [adminTokenHash(token)]);
}

export const getCurrentAdmin = cache(async (): Promise<AdminUser | null> => {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  const sql = getSql();
  const rows = await sql.query(
    `SELECT a.id, a.email FROM admin_sessions s
     JOIN admin_users a ON a.id = s.admin_id
     WHERE s.token_hash = $1 AND s.expires_at > now()
     LIMIT 1`,
    [adminTokenHash(token)],
  );
  const row = (Array.isArray(rows) ? rows[0] : null) as Record<string, unknown> | null;
  if (!row) return null;
  return { id: String(row.id), email: asText(row.email) ?? "" };
});

export async function requireAdmin(): Promise<AdminUser> {
  const admin = await getCurrentAdmin();
  if (!admin) throw new HttpError(401, "অ্যাডমিন লগইন করা নেই।");
  return admin;
}

export async function changeAdminPassword(admin: AdminUser, current: string, next: string) {
  if (next.length < 10 || next.length > 200) throw new HttpError(400, "নতুন পাসওয়ার্ড অন্তত ১০ অক্ষরের দিন।");
  const sql = getSql();
  const rows = await sql.query(`SELECT password_hash FROM admin_users WHERE id = $1`, [admin.id]);
  const stored = String(((Array.isArray(rows) ? rows[0] : {}) as Record<string, unknown>)?.password_hash ?? "");
  if (!verifyPassword(current, stored)) throw new HttpError(400, "বর্তমান পাসওয়ার্ড ভুল।");
  await sql.query(`UPDATE admin_users SET password_hash = $2 WHERE id = $1`, [admin.id, hashPassword(next)]);
}
