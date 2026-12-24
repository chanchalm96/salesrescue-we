import { cookies } from "next/headers";
import { connection } from "next/server";
import { createSession, loginStoreOrMember, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { sessionStore } from "@/lib/stores";

export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request);
    // "email" holds either the email or the mobile number.
    const identifier = textField(body.email, 160).trim();
    const password = typeof body.password === "string" ? body.password : "";
    if (!identifier || !password) throw new HttpError(400, "ইমেইল/মোবাইল নম্বর ও পাসওয়ার্ড দিন।");
    const { store, memberId, memberName } = await loginStoreOrMember(identifier, password);
    const token = await createSession(store.id, { memberId });
    const jar = await cookies();
    jar.set(SESSION_COOKIE, token, sessionCookieOptions());
    return json({ ok: true, store: sessionStore({ ...store, memberId, memberName }) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
