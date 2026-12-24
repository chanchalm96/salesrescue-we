import { cookies } from "next/headers";
import { connection } from "next/server";
import { deviceLabel, passwordChangedEmail, sendOwnerEmail } from "@/lib/account-emails";
import { hashPassword, hashSessionToken, requireOwner, SESSION_COOKIE, verifyPassword } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { HttpError, json, readJson, toErrorResponse } from "@/lib/http";

/** Body: { current, next }. Changes the shop's password and signs out every other device. */
export async function POST(request: Request) {
  await connection();
  try {
    const store = await requireOwner();
    if (store.impersonatedBy) throw new HttpError(403, "Super Admin হিসেবে দেখার সময় পাসওয়ার্ড বদলানো যায় না।");
    const body = await readJson(request);
    const current = typeof body.current === "string" ? body.current : "";
    const next = typeof body.next === "string" ? body.next : "";
    if (!current || !verifyPassword(current, store.passwordHash)) throw new HttpError(400, "বর্তমান পাসওয়ার্ড সঠিক নয়।");
    if (next.length < 8 || next.length > 200) throw new HttpError(400, "পাসওয়ার্ড অন্তত ৮ অক্ষরের হতে হবে।");
    if (next === current) throw new HttpError(400, "নতুন পাসওয়ার্ড আগেরটার চেয়ে আলাদা দিন।");
    const sql = getSql();
    await sql.query(`UPDATE stores SET password_hash = $2 WHERE id = $1`, [store.id, hashPassword(next)]);
    const token = (await cookies()).get(SESSION_COOKIE)?.value ?? "";
    await sql.query(`DELETE FROM sessions WHERE store_id = $1 AND token_hash <> $2 AND impersonator_admin_id IS NULL`, [
      store.id,
      hashSessionToken(token),
    ]);
    sendOwnerEmail(store, passwordChangedEmail(store, { how: "settings", device: deviceLabel(request.headers.get("user-agent")) }));
    return json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
