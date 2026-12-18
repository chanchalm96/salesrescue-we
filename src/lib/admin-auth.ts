import "server-only";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import QRCode from "qrcode";
import { cache } from "react";
import { audit } from "@/lib/audit";
import { hashPassword, hashSessionToken, verifyPassword } from "@/lib/auth";
import { hashIp, requestClientIp } from "@/lib/courier-access";
import { asText, getSql } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { dhakaTodayKey } from "@/lib/overview-series";
import {
  generateRecoveryCodes,
  generateTotpSecret,
  normalizeRecoveryCode,
  openSecret,
  otpauthUrl,
  sealSecret,
  verifyTotp,
} from "@/lib/totp";

/**
 * Super-admin sign-in. Separate cookie and session table from shop logins, so a shop session
 * never opens the super-admin panel. Password alone is not enough: every session must pass a
 * 6-digit authenticator code (2FA) before any admin data or action is reachable.
 */
const PRODUCTION = process.env.NODE_ENV === "production";
// __Host- cookies must be Secure, path=/ and have no Domain: they cannot be set by a subdomain.
export const ADMIN_COOKIE = PRODUCTION ? "__Host-sr_admin" : "sr_admin";
const ADMIN_SESSION_HOURS = 12;
const IDLE_MINUTES = 30;
const LOGIN_ATTEMPTS_PER_DAY = 20;
const MFA_ATTEMPTS_PER_SESSION = 5;
// "Remember this device": after one passed 2FA check, this browser skips the code for 30 days.
// The password is still asked every time.
export const TRUST_COOKIE = PRODUCTION ? "__Host-sr_admin_trust" : "sr_admin_trust";
const TRUST_DAYS = 30;

export function trustCookieOptions() {
  return {
    httpOnly: true,
    secure: PRODUCTION,
    sameSite: "strict" as const,
    path: "/",
    maxAge: TRUST_DAYS * 24 * 60 * 60,
  };
}

function trustTokenHash(token: string): string {
  return hashSessionToken(`admin-trust:${token}`);
}

export type AdminUser = { id: string; email: string };

export type AdminSession = {
  sessionId: string;
  admin: AdminUser;
  mfaDone: boolean;
  hasTotp: boolean;
};

export function adminCookieOptions() {
  return {
    httpOnly: true,
    secure: PRODUCTION,
    sameSite: "strict" as const,
    path: "/",
    maxAge: ADMIN_SESSION_HOURS * 60 * 60,
  };
}

function adminTokenHash(token: string): string {
  return hashSessionToken(`admin:${token}`);
}

function recoveryHash(code: string): string {
  return hashSessionToken(`admin-recovery:${normalizeRecoveryCode(code)}`);
}

function firstRow(rows: unknown): Record<string, unknown> | null {
  return (Array.isArray(rows) ? rows[0] : null) as Record<string, unknown> | null;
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

/**
 * Step 1: email + password. Returns a session token that is not usable until 2FA passes,
 * unless this browser carries a valid "remember this device" cookie for the same admin.
 */
export async function loginAdmin(
  request: Request,
  email: string,
  password: string,
  trustToken?: string,
): Promise<{ token: string; hasTotp: boolean; trusted: boolean }> {
  await limitLoginAttempts(request);
  const sql = getSql();
  const row = firstRow(await sql.query(`SELECT id, password_hash, totp_secret_enc FROM admin_users WHERE email = $1 LIMIT 1`, [email]));
  // Always run one scrypt so a wrong email takes as long as a wrong password.
  const stored = row ? String(row.password_hash ?? "") : hashPassword(randomBytes(12).toString("hex"));
  if (!verifyPassword(password, stored) || !row) {
    await audit({ actor: { type: "anonymous", label: email }, action: "admin.login_failed", request });
    throw new HttpError(401, "ইমেইল বা পাসওয়ার্ড ভুল।");
  }
  const token = randomBytes(32).toString("base64url");
  await sql.query(`DELETE FROM admin_sessions WHERE expires_at < now() OR last_seen_at < now() - ($1::int * interval '1 minute')`, [IDLE_MINUTES]);
  await sql.query(
    `INSERT INTO admin_sessions (admin_id, token_hash, expires_at)
     VALUES ($1, $2, now() + ($3::int * interval '1 hour'))`,
    [String(row.id), adminTokenHash(token), ADMIN_SESSION_HOURS],
  );
  const hasTotp = Boolean(row.totp_secret_enc);
  if (hasTotp && trustToken) {
    const trusted = await sql.query(
      `UPDATE admin_trusted_devices SET last_used_at = now()
       WHERE token_hash = $1 AND admin_id = $2 AND expires_at > now()
       RETURNING id`,
      [trustTokenHash(trustToken), String(row.id)],
    );
    if (Array.isArray(trusted) && trusted.length > 0) {
      await sql.query(`UPDATE admin_sessions SET mfa_at = now() WHERE token_hash = $1`, [adminTokenHash(token)]);
      await sql.query(`UPDATE admin_users SET last_login_at = now() WHERE id = $1`, [String(row.id)]);
      await audit({ actor: { type: "admin", id: String(row.id), label: email }, action: "admin.login_trusted_device", request });
      return { token, hasTotp, trusted: true };
    }
  }
  return { token, hasTotp, trusted: false };
}

/** Remembers this browser for 30 days. Call only right after a passed 2FA check. */
export async function trustThisDevice(request: Request, admin: AdminUser): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const sql = getSql();
  await sql.query(`DELETE FROM admin_trusted_devices WHERE expires_at < now()`);
  await sql.query(
    `INSERT INTO admin_trusted_devices (admin_id, token_hash, user_agent, expires_at)
     VALUES ($1, $2, $3, now() + ($4::int * interval '1 day'))`,
    [admin.id, trustTokenHash(token), (request.headers.get("user-agent") ?? "").slice(0, 300), TRUST_DAYS],
  );
  await audit({ actor: adminActor(admin), action: "admin.device_trusted", request });
  return token;
}

export type TrustedDevice = { id: string; userAgent: string; createdAt: string; lastUsedAt: string | null; expiresAt: string };

export async function listTrustedDevices(admin: AdminUser): Promise<TrustedDevice[]> {
  const sql = getSql();
  const rows = await sql.query(
    `SELECT id, user_agent, created_at, last_used_at, expires_at FROM admin_trusted_devices
     WHERE admin_id = $1 AND expires_at > now() ORDER BY created_at DESC`,
    [admin.id],
  );
  const iso = (value: unknown) => (value instanceof Date ? value.toISOString() : value == null ? null : String(value));
  return (Array.isArray(rows) ? rows : []).map((raw) => {
    const row = raw as Record<string, unknown>;
    return {
      id: String(row.id),
      userAgent: asText(row.user_agent) ?? "",
      createdAt: iso(row.created_at) ?? "",
      lastUsedAt: iso(row.last_used_at),
      expiresAt: iso(row.expires_at) ?? "",
    };
  });
}

/** Forgets every remembered browser: each one needs the authenticator code again. */
export async function forgetTrustedDevices(request: Request, admin: AdminUser) {
  const sql = getSql();
  await sql.query(`DELETE FROM admin_trusted_devices WHERE admin_id = $1`, [admin.id]);
  await audit({ actor: adminActor(admin), action: "admin.devices_forgotten", request });
}

export async function logoutAdmin(token: string | undefined) {
  if (!token) return;
  const sql = getSql();
  await sql.query(`DELETE FROM admin_sessions WHERE token_hash = $1`, [adminTokenHash(token)]);
}

/** Any live session, with or without 2FA done. Enforces the 30-minute idle timeout. */
export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  const sql = getSql();
  const row = firstRow(
    await sql.query(
      `SELECT s.id AS session_id, s.mfa_at, s.last_seen_at, a.id, a.email, a.totp_secret_enc
       FROM admin_sessions s
       JOIN admin_users a ON a.id = s.admin_id
       WHERE s.token_hash = $1 AND s.expires_at > now()
       LIMIT 1`,
      [adminTokenHash(token)],
    ),
  );
  if (!row) return null;
  const lastSeen = new Date(String(row.last_seen_at)).getTime();
  if (Date.now() - lastSeen > IDLE_MINUTES * 60_000) {
    await sql.query(`DELETE FROM admin_sessions WHERE id = $1`, [String(row.session_id)]);
    return null;
  }
  if (Date.now() - lastSeen > 60_000) {
    await sql.query(`UPDATE admin_sessions SET last_seen_at = now() WHERE id = $1`, [String(row.session_id)]);
  }
  return {
    sessionId: String(row.session_id),
    admin: { id: String(row.id), email: asText(row.email) ?? "" },
    mfaDone: row.mfa_at != null,
    hasTotp: Boolean(row.totp_secret_enc),
  };
});

/** The signed-in admin, only once 2FA has passed. */
export const getCurrentAdmin = cache(async (): Promise<AdminUser | null> => {
  const session = await getAdminSession();
  return session?.mfaDone ? session.admin : null;
});

export async function requireAdmin(): Promise<AdminUser> {
  const admin = await getCurrentAdmin();
  if (!admin) throw new HttpError(401, "অ্যাডমিন লগইন করা নেই।");
  return admin;
}

/** A session that passed the password step but not 2FA yet. */
async function requirePasswordStep(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) throw new HttpError(401, "আবার লগইন করুন।");
  return session;
}

async function countMfaFailure(session: AdminSession, request: Request): Promise<never> {
  const sql = getSql();
  const row = firstRow(
    await sql.query(`UPDATE admin_sessions SET mfa_failures = mfa_failures + 1 WHERE id = $1 RETURNING mfa_failures`, [session.sessionId]),
  );
  await audit({ actor: { type: "admin", id: session.admin.id, label: session.admin.email }, action: "admin.mfa_failed", request });
  if (Number(row?.mfa_failures ?? 0) >= MFA_ATTEMPTS_PER_SESSION) {
    await sql.query(`DELETE FROM admin_sessions WHERE id = $1`, [session.sessionId]);
    throw new HttpError(401, "অনেকবার ভুল কোড। আবার শুরু থেকে লগইন করুন।");
  }
  throw new HttpError(400, "কোড মেলেনি। অ্যাপে এখন যে কোড দেখাচ্ছে সেটা দিন।");
}

async function markMfaDone(session: AdminSession) {
  const sql = getSql();
  await sql.query(`UPDATE admin_sessions SET mfa_at = now(), mfa_failures = 0 WHERE id = $1`, [session.sessionId]);
  await sql.query(`UPDATE admin_users SET last_login_at = now() WHERE id = $1`, [session.admin.id]);
}

/** Step 2 for an admin who already has an authenticator: a 6-digit code or a recovery code. */
export async function verifyAdminMfa(
  request: Request,
  code: string,
): Promise<{ usedRecovery: boolean; recoveryLeft: number; admin: AdminUser }> {
  const session = await requirePasswordStep();
  if (!session.hasTotp) throw new HttpError(409, "আগে Authenticator অ্যাপ যুক্ত করুন।");
  const sql = getSql();
  const row = firstRow(await sql.query(`SELECT totp_secret_enc, totp_last_step, recovery_codes FROM admin_users WHERE id = $1`, [session.admin.id]));
  if (!row) throw new HttpError(401, "আবার লগইন করুন।");
  const recovery = Array.isArray(row.recovery_codes) ? (row.recovery_codes as string[]) : [];
  const clean = code.trim();
  const actor = { type: "admin" as const, id: session.admin.id, label: session.admin.email };

  if (/^\d{6}$/.test(clean.replace(/\s/g, ""))) {
    const step = verifyTotp(openSecret(String(row.totp_secret_enc)), clean);
    // A code that was already used once (even by us) is refused: stops replay of a seen code.
    if (step === null || step <= Number(row.totp_last_step ?? -1)) return countMfaFailure(session, request);
    const updated = await sql.query(
      `UPDATE admin_users SET totp_last_step = $2 WHERE id = $1 AND (totp_last_step IS NULL OR totp_last_step < $2) RETURNING id`,
      [session.admin.id, step],
    );
    if (!Array.isArray(updated) || updated.length === 0) return countMfaFailure(session, request);
    await markMfaDone(session);
    await audit({ actor, action: "admin.login", request });
    return { usedRecovery: false, recoveryLeft: recovery.length, admin: session.admin };
  }

  const hash = recoveryHash(clean);
  if (!recovery.includes(hash)) return countMfaFailure(session, request);
  const updated = await sql.query(
    `UPDATE admin_users SET recovery_codes = array_remove(recovery_codes, $2) WHERE id = $1 AND $2 = ANY(recovery_codes) RETURNING id`,
    [session.admin.id, hash],
  );
  if (!Array.isArray(updated) || updated.length === 0) return countMfaFailure(session, request);
  await markMfaDone(session);
  await audit({ actor, action: "admin.login_recovery_code", request, details: { left: recovery.length - 1 } });
  return { usedRecovery: true, recoveryLeft: recovery.length - 1, admin: session.admin };
}

/** First sign-in: makes a new authenticator secret and shows it as a QR code. */
export async function startTotpSetup(): Promise<{ secret: string; qrSvg: string; email: string }> {
  const session = await requirePasswordStep();
  if (session.hasTotp) throw new HttpError(409, "Authenticator আগেই যুক্ত আছে।");
  const secret = generateTotpSecret();
  const sql = getSql();
  await sql.query(`UPDATE admin_users SET totp_pending_enc = $2 WHERE id = $1 AND totp_secret_enc IS NULL`, [session.admin.id, sealSecret(secret)]);
  const qrSvg = await QRCode.toString(otpauthUrl(secret, session.admin.email), { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return { secret, qrSvg, email: session.admin.email };
}

/** Confirms the first code from the app, turns 2FA on and returns one-time recovery codes. */
export async function confirmTotpSetup(request: Request, code: string): Promise<{ recoveryCodes: string[]; admin: AdminUser }> {
  const session = await requirePasswordStep();
  if (session.hasTotp) throw new HttpError(409, "Authenticator আগেই যুক্ত আছে।");
  const sql = getSql();
  const row = firstRow(await sql.query(`SELECT totp_pending_enc FROM admin_users WHERE id = $1`, [session.admin.id]));
  const pending = asText(row?.totp_pending_enc);
  if (!pending) throw new HttpError(409, "আগে QR কোড বানান।");
  const step = verifyTotp(openSecret(pending), code);
  if (step === null) return countMfaFailure(session, request);
  const codes = generateRecoveryCodes();
  const updated = await sql.query(
    `UPDATE admin_users
     SET totp_secret_enc = totp_pending_enc, totp_pending_enc = NULL, totp_last_step = $2, recovery_codes = $3
     WHERE id = $1 AND totp_secret_enc IS NULL AND totp_pending_enc = $4
     RETURNING id`,
    [session.admin.id, step, codes.map(recoveryHash), pending],
  );
  if (!Array.isArray(updated) || updated.length === 0) throw new HttpError(409, "আবার চেষ্টা করুন।");
  await markMfaDone(session);
  await audit({ actor: { type: "admin", id: session.admin.id, label: session.admin.email }, action: "admin.mfa_enabled", request });
  return { recoveryCodes: codes, admin: session.admin };
}

/** Replaces the recovery codes (old ones stop working). Needs a current 6-digit code. */
export async function regenerateRecoveryCodes(request: Request, admin: AdminUser, code: string): Promise<string[]> {
  const sql = getSql();
  const row = firstRow(await sql.query(`SELECT totp_secret_enc, totp_last_step FROM admin_users WHERE id = $1`, [admin.id]));
  const step = row?.totp_secret_enc ? verifyTotp(openSecret(String(row.totp_secret_enc)), code) : null;
  if (step === null || step <= Number(row?.totp_last_step ?? -1)) throw new HttpError(400, "কোড মেলেনি।");
  const codes = generateRecoveryCodes();
  await sql.query(`UPDATE admin_users SET recovery_codes = $2, totp_last_step = $3 WHERE id = $1`, [admin.id, codes.map(recoveryHash), step]);
  await audit({ actor: { type: "admin", id: admin.id, label: admin.email }, action: "admin.recovery_codes_reset", request });
  return codes;
}

export async function recoveryCodesLeft(admin: AdminUser): Promise<number> {
  const sql = getSql();
  const row = firstRow(await sql.query(`SELECT cardinality(recovery_codes) AS n FROM admin_users WHERE id = $1`, [admin.id]));
  return Number(row?.n ?? 0);
}

export async function changeAdminPassword(request: Request, admin: AdminUser, current: string, next: string) {
  if (next.length < 10 || next.length > 200) throw new HttpError(400, "নতুন পাসওয়ার্ড অন্তত ১০ অক্ষরের দিন।");
  const sql = getSql();
  const row = firstRow(await sql.query(`SELECT password_hash FROM admin_users WHERE id = $1`, [admin.id]));
  if (!verifyPassword(current, String(row?.password_hash ?? ""))) throw new HttpError(400, "বর্তমান পাসওয়ার্ড ভুল।");
  await sql.query(`UPDATE admin_users SET password_hash = $2 WHERE id = $1`, [admin.id, hashPassword(next)]);
  // Sign out every other admin session: a changed password should end any stolen session.
  const session = await getAdminSession();
  await sql.query(`DELETE FROM admin_trusted_devices WHERE admin_id = $1`, [admin.id]);
  await sql.query(`DELETE FROM admin_sessions WHERE admin_id = $1 AND id <> $2`, [admin.id, session?.sessionId ?? "00000000-0000-0000-0000-000000000000"]);
  await audit({ actor: { type: "admin", id: admin.id, label: admin.email }, action: "admin.password_changed", request });
}

export function adminActor(admin: AdminUser) {
  return { type: "admin" as const, id: admin.id, label: admin.email };
}
