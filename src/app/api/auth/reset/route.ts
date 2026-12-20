import { cookies } from "next/headers";
import { connection } from "next/server";
import { deviceLabel, passwordChangedEmail, sendOwnerEmail } from "@/lib/account-emails";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { completePasswordReset } from "@/lib/password-reset";
import { sessionStore } from "@/lib/stores";

/** Body: { identifier, code, password }. On success the shop is logged in with the new password. */
export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request);
    const identifier = textField(body.identifier, 160).trim();
    const code = textField(body.code, 20);
    const password = typeof body.password === "string" ? body.password : "";
    if (!identifier || !code || !password) throw new HttpError(400, "কোড আর নতুন পাসওয়ার্ড দিন।");
    const store = await completePasswordReset(identifier, code, password);
    sendOwnerEmail(store, passwordChangedEmail(store, { how: "reset", device: deviceLabel(request.headers.get("user-agent")) }));
    const token = await createSession(store.id);
    const jar = await cookies();
    jar.set(SESSION_COOKIE, token, sessionCookieOptions());
    return json({ ok: true, store: sessionStore(store) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
