import { cookies } from "next/headers";
import { connection } from "next/server";
import { createSession, loginStore, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { HttpError, json, readJson, textField, toErrorResponse } from "@/lib/http";
import { sessionStore } from "@/lib/stores";

export async function POST(request: Request) {
  await connection();
  try {
    const body = await readJson(request);
    const email = textField(body.email, 160).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !password) throw new HttpError(400, "ইমেইল ও পাসওয়ার্ড দিন।");
    const store = await loginStore(email, password);
    const token = await createSession(store.id);
    const jar = await cookies();
    jar.set(SESSION_COOKIE, token, sessionCookieOptions());
    return json({ ok: true, store: sessionStore(store) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
